/** Managers and executives: portraits, skills, moods, hiring. */
import { useMemo } from 'preact/hooks';
import { unitOf } from '../../app/play';
import { back, run, toast, useGame } from '../../app/state';
import type { Glyph } from '../../data/glyphs';
import { hireExec, hireManager, interview, setPay } from '../../sim/actions';
import { ROLES, TRAITS } from '../../sim/data/people';
import { fairPay, FIELD_NAMES, FIELDS, guess, moodParts, overall } from '../../sim/people';
import { money } from '../../sim/say';
import type { Company, Person, Role, Unit } from '../../sim/types';
import { ask } from '../kit/ask';
import { Btn, cx, Icon, Stars } from '../kit/base';
import { Face } from '../kit/face';
import { placeName, TONE } from '../kit/parts';
import { Dial } from '../kit/slider';
import { Sheet } from '../kit/shell';

/** Known skills as full bars, unknown ones as a range. */
export function Skill({ p, know }: { p: Person; know: boolean }) {
  return (
    <div class="skills">
      {FIELDS.map((f) => {
        const [lo, hi] = guess(p, f);
        const v = p.sk[f];
        return (
          <div key={f}>
            <span class="t12 dim">{FIELD_NAMES[f]}</span>
            <span class="rail">{know ? <i style={{ width: `${v * 10}%` }} /> : <i class="maybe" style={{ left: `${lo * 10}%`, width: `${(hi - lo) * 10}%` }} />}</span>
            <b class="t13 num">{know ? v.toFixed(1) : `${lo}–${hi}`}</b>
          </div>
        );
      })}
    </div>
  );
}
export const moodWord = (m: number) => (m > 0.75 ? 'Happy' : m > 0.5 ? 'Content' : m > 0.33 ? 'Restless' : 'Wants to leave');
export const moodIcon = (m: number): Glyph => (m > 0.6 ? 'smiley' : m > 0.4 ? 'smiley-meh' : 'smiley-sad');

/** Somebody who works for you: who they are, how they feel, what they earn. */
export function PersonCard({ p, c, u, onFire, children }: { p: Person; c: Company; u: Unit | null; onFire: () => void; children?: preact.ComponentChildren }) {
  const g = useGame();
  const loyal = g.you.perks.includes('loyal');
  const parts = moodParts(c, p, u, loyal);
  const fair = fairPay(p.role, p.sk);
  const worst = parts[0];
  return (
    <div class="panel stack g3">
      <div class="row top" style={{ gap: '12px' }}>
        <Face f={p.face} s={64} wear={undefined} />
        <div class="grow">
          <b class="t17">{p.name}</b>
          <div class="t13 dim">{ROLES[p.role].name}, {money(p.pay)} a week</div>
          <div class="row top t13" style={{ marginTop: '4px', gap: '5px' }}>
            <Icon n={moodIcon(p.mood)} s={17} class={p.mood > 0.6 ? 'good' : p.mood > 0.4 ? 'warn' : 'bad'} />
            <span><b>{moodWord(p.mood)}</b>{worst && worst.v < -0.04 && <span class="dim">, {worst.label.toLowerCase()}</span>}</span>
          </div>
        </div>
        <div class="right"><Stars v={overall(p.sk) / 2} s={13} /></div>
      </div>
      <p class="t13 row"><span class="chip">{TRAITS[p.trait].name}</span><span class="dim">{TRAITS[p.trait].note}</span></p>
      <Skill p={p} know />
      <Dial name="Pay a week" value={money(p.pay, true)} label={`Pay of ${p.name}`} v={p.pay} min={Math.round((fair * 0.6) / 10) * 10} max={Math.round((fair * 1.7) / 10) * 10} step={10} marks={[fair]} onInput={(v) => run(() => setPay(p, v), null)} note={`Others would pay about ${money(fair)}.`} />
      {children}
      <Btn kind="quiet" size="small" icon="user-minus" onClick={() => ask({ tone: 'r-hq', title: `Let ${p.name} go?`, body: `Two to four weeks of pay are due today. The work comes back to you until you hire somebody new.`, yes: 'Let go', bad: true, go: onFire })}>Let {p.name.split(' ')[0]} go</Btn>
    </div>
  );
}

/** Candidates for a location (id = unit) or a head office (id = company, arg = role). */
export function HireSheet({ id = '', arg }: { id?: string; arg?: string }) {
  const g = useGame();
  const x = unitOf(g, id);
  const c = x?.c ?? g.cos[id];
  const list = useMemo(() => (arg ? g.heads.filter((p) => p.role === arg) : [...g.pool]).sort((a, b) => overall(b.sk) - overall(a.sk)), [g.pool, g.heads, arg]);
  const all = arg ? g.heads : g.pool;
  const know = (p: Person) => p.seen || g.you.perks.includes('nose');
  const next = arg ? 4 - (g.week % 4) : Math.max(1, 2 - (g.week - g.poolWeek));
  return (
    <Sheet tone={x ? TONE[x.u.kind] : 'r-hq'} title={arg ? `Hire: ${ROLES[arg as Role].name}` : 'Hire a manager'} sub={x ? placeName(x.u) : ROLES[arg ?? 'coo'].note}>
      <p class="t13 dim row between"><span>New applicants in {next} {next === 1 ? 'week' : 'weeks'}</span><span class="row" style={{ gap: '4px' }}><Icon n="clock" s={15} />{g.you.time} {g.you.time === 1 ? 'hour' : 'hours'} left</span></p>
      {list.filter((p) => all.includes(p)).map((p) => (
        <div class="panel stack g3" key={p.id}>
          <div class="row" style={{ gap: '12px' }}>
            <Face f={p.face} s={56} />
            <div class="grow">
              <b class="t17">{p.name}</b>
              <div class="t13 dim">{TRAITS[p.trait].name}. {TRAITS[p.trait].note}.</div>
            </div>
          </div>
          <Skill p={p} know={know(p)} />
          <div class="two">
            {know(p) ? <span class="t13 dim row" style={{ justifyContent: 'center' }}><Icon n="check-circle" s={18} class="good" />You have met</span> : (
              <Btn kind="dark" icon="chats-circle" disabled={g.you.time < 1} sub="1 hour" onClick={() => run((gg) => interview(gg, p.id), 'good')}>Interview</Btn>
            )}
            <Btn
              icon="handshake" sound={null} sub={`${money(p.pay)} a week`}
              onClick={() => {
                const ok = run((gg) => (x ? hireManager(gg, x.c, x.u, p.id) : hireExec(gg, c, p.id)), 'sign');
                if (!ok) return;
                toast(`${p.name} starts on Monday`, 'good');
                back();
              }}
            >
              Hire
            </Btn>
          </div>
        </div>
      ))}
      {!list.length && <p class="dim center">Nobody applied this time. Look again in {next} {next === 1 ? 'week' : 'weeks'}.</p>}
      <p class={cx('t12 dim3 center')}>Signing costs one week of pay{arg ? ' twice over' : ''}.</p>
    </Sheet>
  );
}
