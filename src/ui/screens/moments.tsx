/** Full-screen moments: something was opened, reached, printed or joined. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { city } from '../../app/city';
import { lens, pickLens } from '../../app/go';
import { buzz } from '../../app/haptics';
import { type Moment, moments, nextMoment, unitOf, wins } from '../../app/play';
import { back, calm, run, useGame } from '../../app/state';
import { sfx } from '../../audio/sound';
import { AREAS, SITE } from '../../city/grid';
import { choosePerk, GOAL, levelXp, perksDue, titleOf } from '../../sim/goals';
import { PERK } from '../../sim/data/life';
import { cents, pct } from '../../sim/say';
import { Btn, cx, hex, Icon, Logo, Num, Ring } from '../kit/base';
import { Confetti } from '../kit/confetti';
import { Face } from '../kit/face';
import { Sheet } from '../kit/shell';
import { inkOn } from '../../city/atlas';
import { Paper } from './paper';
import { Kept, YearEnd } from './year';

export function Moments() {
  const m = moments.value[0];
  if (!m) return null;
  const key = `${m.k}${moments.value.length}`;
  if (m.k === 'paper') return <Issue key={key} n={m.n} />;
  if (m.k === 'level') return <LevelUp key={key} level={m.level} />;
  if (m.k === 'ribbon') return <Ribbon key={key} id={m.unit} />;
  if (m.k === 'bell') return <Bell key={key} m={m} />;
  if (m.k === 'merge') return <Merged key={key} m={m} />;
  if (m.k === 'kept') return <Kept key={key} v={m.v} />;
  if (m.k === 'year') return <YearEnd key={key} n={m.n} />;
  return <Won key={key} title={m.title} text={m.text} />;
}
const useLater = (f: () => void, ms: number) => {
  useEffect(() => {
    const t = setTimeout(f, calm() ? Math.min(ms, 60) : ms);
    return () => clearTimeout(t);
  }, []);
};

function Issue({ n }: { n: number }) {
  useEffect(() => sfx('paper'), []);
  return (
    <div class="moment news r-city" role="dialog" aria-label="Newspaper">
      <div class="thrown"><Paper n={n} /></div>
      <div class="ft"><Btn wide size="big" onClick={nextMoment}>Put it down</Btn></div>
    </div>
  );
}

/** Choose one of three. */
export function PerkPick({ onDone }: { onDone: () => void }) {
  const g = useGame();
  const [on, setOn] = useState('');
  const list = g.you.offer ?? [];
  const pick = (id: string) => {
    if (on) return;
    setOn(id);
    sfx('star', 1);
    buzz('good');
    setTimeout(() => {
      run((gg) => { choosePerk(gg, id); return null; }, null);
      setOn('');
      onDone();
    }, calm() ? 80 : 620);
  };
  return (
    <div class="perks">
      {list.map((id, i) => (
        <button type="button" key={id} class={cx('perk', on === id && 'on', !!on && on !== id && 'off')} style={{ animationDelay: `${120 + i * 90}ms` }} onClick={() => pick(id)}>
          <Icon n={PERK[id].icon} s={38} />
          <b>{PERK[id].name}</b>
          <span class="t13">{PERK[id].note}</span>
        </button>
      ))}
    </div>
  );
}
export function PerkSheet() {
  const g = useGame();
  const more = perksDue(g);
  return (
    <Sheet tone="r-home" title="What have you learned?" sub={more > 1 ? `${more} choices are open` : 'It stays with you for the whole career'}>
      <PerkPick onDone={() => { if (perksDue(g) < 1) back(); }} />
    </Sheet>
  );
}
function LevelUp({ level }: { level: number }) {
  const g = useGame();
  const fresh = titleOf(level) !== titleOf(level - 1);
  useEffect(() => {
    sfx('level');
    buzz('big');
  }, []);
  return (
    <div class="moment r-home" role="dialog" aria-label={`Level ${level}`}>
      <div class="rays" aria-hidden="true" />
      <Confetti />
      <div class="mid">
        <div class="medal"><Ring v={(g.you.xp - levelXp(g.you.level)) / (levelXp(g.you.level + 1) - levelXp(g.you.level))} s={132} w={7}><Face f={g.you.face} s={108} /></Ring></div>
        <h2 class="t40 w8">Level {level}</h2>
        <p class="t17 dim">{fresh ? <>People call you <b class="gold">{titleOf(level)}</b> now</> : `${titleOf(level)}, and getting better at it`}</p>
      </div>
      {g.you.offer?.length ? (
        <div class="low">
          <h3 class="t15 w7 center">Take one thing you have learned</h3>
          <PerkPick onDone={() => { if (!g.you.offer?.length) nextMoment(); }} />
        </div>
      ) : <div class="ft"><Btn wide size="big" onClick={nextMoment}>Back to work</Btn></div>}
    </div>
  );
}

/** Opening day: the ribbon has to be cut by somebody. */
function Ribbon({ id }: { id: string }) {
  const g = useGame();
  const x = unitOf(g, id);
  const [cut, setCut] = useState(false);
  const snip = () => {
    if (cut) return;
    setCut(true);
    sfx('sign');
    buzz('big');
    setTimeout(() => sfx('good'), 160);
    setTimeout(nextMoment, calm() ? 700 : 2500);
  };
  useEffect(() => {
    if (!x) return nextMoment();
    // only the new sign shows on the map while the ribbon is up
    city?.setFilter((p) => p.site === x.u.site);
    return () => pickLens(lens.value);
  }, []);
  if (!x) return null;
  const site = SITE[x.u.site];
  return (
    <div class={cx('moment clear opening', cut && 'cut')} role="dialog" aria-label="Opening day" onPointerDown={snip}>
      {cut && <Confetti from={0.2} n={110} />}
      <div class="name">
        <Logo c={x.c} s={64} />
        <h2 class="t30 w8">{cut ? 'Open!' : 'Opening day'}</h2>
        <p class="t15">{x.u.kind === 'airline' ? `${x.c.name} takes off from JFK` : `${x.c.name}, ${site.name}, ${AREAS[site.area].name}`}</p>
      </div>
      <button type="button" class="ribbon" aria-label="Cut the ribbon" style={{ '--band': hex(x.c.color), color: inkOn(x.c.color) } as Record<string, string>}>
        <span class="l" /><span class="r" />
        <svg viewBox="0 0 120 84" width="120" height="84" aria-hidden="true"><path d="M60 40C40 6 8 6 10 28s34 18 50 14c16 4 48 8 50-14S80 6 60 40z" /><path d="M56 44 38 82l14-6 8-26 8 26 14 6-18-38z" /><circle cx="60" cy="41" r="9" /></svg>
      </button>
      {!cut && <p class="hint t14 w6">Tap to cut the ribbon</p>}
    </div>
  );
}

function Bell({ m }: { m: Extract<Moment, { k: 'bell' }> }) {
  const g = useGame();
  const c = g.cos[m.co];
  const [n, setN] = useState(0);
  const el = useRef<HTMLButtonElement>(null);
  const done = n >= 3;
  const ring = () => {
    if (done) return;
    sfx('bell');
    buzz('key');
    setN(n + 1);
    el.current?.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(22deg)' }, { transform: 'rotate(-17deg)' }, { transform: 'rotate(9deg)' }, { transform: 'rotate(0)' }], { duration: 620, easing: 'ease-out' });
  };
  if (!c) return null;
  const first = c.price / (1 + m.pop);
  return (
    <div class="moment r-market" role="dialog" aria-label={`${c.name} on the exchange`}>
      {done && <Confetti n={130} />}
      <div class="mid">
        <Logo c={c} s={72} />
        <h2 class="t24 w8">{done ? `${c.tick} is trading` : `${c.name} goes public`}</h2>
        <button type="button" class="bell" ref={el} onClick={ring} aria-label="Ring the bell"><Icon n="bell" s={170} /></button>
        {done ? (
          <div class="center"><div class="t40 w8 num"><Num v={c.price} from={first} f="cents" ms={1500} tick /></div><p class={cx('t17 w7', m.pop >= 0 ? 'good' : 'bad')}>{m.pop >= 0 ? '+' : ''}{pct(m.pop, 1)} on the first day</p></div>
        ) : <p class="t15 dim">{['Ring it three times', 'Again', 'Once more, louder'][n]}</p>}
      </div>
      <div class="ft">{done ? <Btn wide size="big" onClick={nextMoment}>Shake some hands</Btn> : <span class="t13 dim3 center" style={{ display: 'block' }}>{c.holders ? `Priced at ${cents(first)} a share` : ''}</span>}</div>
    </div>
  );
}
function Merged({ m }: { m: Extract<Moment, { k: 'merge' }> }) {
  const g = useGame();
  const a = g.cos[m.a];
  const b = g.cos[m.b];
  useLater(() => { sfx('pop'); buzz('big'); }, 900);
  if (!a || !b) return null;
  return (
    <div class="moment r-hq" role="dialog" aria-label="Merger">
      <Confetti delay={900} />
      <div class="mid">
        <div class="join"><span><Logo c={b} s={92} /></span><span><Logo c={a} s={92} /></span></div>
        <h2 class="t30 w8">One company</h2>
        <p class="t15 dim">{b.name} is now part of {a.name}: {a.units.length} places under one sign.</p>
      </div>
      <div class="ft"><Btn wide size="big" onClick={nextMoment}>To work</Btn></div>
    </div>
  );
}
function Won({ title, text }: { title: string; text: string }) {
  useEffect(() => { sfx('level'); buzz('big'); }, []);
  return (
    <div class="moment r-home" role="dialog" aria-label={title}>
      <div class="rays" aria-hidden="true" />
      <Confetti n={120} />
      <div class="mid"><div class="medal gold"><Icon n="trophy" s={120} /></div><h2 class="t30 w8">{title}</h2><p class="t15 dim">{text}</p></div>
      <div class="ft"><Btn wide size="big" onClick={nextMoment}>Go on</Btn></div>
    </div>
  );
}

/** Goals that were just reached: a ticket at the top of the screen. */
export function Wins() {
  const id = wins.value[0];
  const q = id ? GOAL[id] : null;
  const hush = moments.value.length > 0;
  useEffect(() => {
    if (!q || hush) return;
    sfx('good');
    buzz('good');
    const t = setTimeout(() => { wins.value = wins.value.slice(1); }, calm() ? 1800 : 2900);
    return () => clearTimeout(t);
  }, [id, hush]);
  if (!q || hush) return null;
  return (
    <button type="button" class="ticket" key={id} onClick={() => { wins.value = wins.value.slice(1); }}>
      <span class="stub"><Icon n={q.icon} s={28} /></span>
      <span class="grow"><b>{q.name}</b><span class="t12">Goal reached</span></span>
      <span class="w8 num">+{q.xp}</span>
    </button>
  );
}
