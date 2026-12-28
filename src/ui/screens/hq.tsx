/** The head office: floors, executives, new products and the brand. The books are in finance.tsx. */
import { useState } from 'preact/hooks';
import { back, closeSheets, layers, room, run, setTab, sheet, toast, useGame } from '../../app/state';
import { AREAS, SITE, SITES } from '../../city/grid';
import type { Glyph } from '../../data/glyphs';
import { floorShot } from '../../scenes/make';
import {
  buyFloor, dropFloor, fireExec, meet, moveCost, moveHq, promote, rentFor, setBudget, setCampaign, setFree, setSalary, setStance, slotsOf, slotsUsed,
} from '../../sim/actions';
import { avg } from '../../sim/core';
import { CAMPAIGNS, FLOOR, FLOORS, LAB, LABS, WORDS } from '../../sim/data/offers';
import { ROLES } from '../../sim/data/people';
import { campCost, labWeeks, startLab, takenSites } from '../../sim/delegate';
import { floor } from '../../sim/eval';
import { boardCap } from '../../sim/events';
import { cap, hqRun, spare } from '../../sim/market';
import { live } from '../../sim/own';
import { EXEC } from '../../sim/people';
import { dateOf, money, pct, weeks } from '../../sim/say';
import type { Company, Game, Industry, Person, Role } from '../../sim/types';
import { ask } from '../kit/ask';
import { Bar, Btn, cx, Empty, H, Icon, type Kids, Levels, Li, Logo, Ring, Seg, Switch } from '../kit/base';
import { Ranked } from '../kit/charts';
import { Face, wearOf } from '../kit/face';
import { Facts } from '../kit/parts';
import { Meet } from './coach';
import { Room, Sheet, type TabDef, useHere, useTab } from '../kit/shell';
import { Dial } from '../kit/slider';
import { Picture } from '../scene/scene';
import { Money } from './finance';
import { look } from '../../app/go';
import { moodIcon, moodWord, PersonCard } from './people';
import { PlaceRow } from './places';

interface P {
  g: Game;
  c: Company;
}
export const STANCES = [{ id: 'growth', name: 'Growth' }, { id: 'balanced', name: 'Balance' }, { id: 'profit', name: 'Profit' }] as const;
const STANCE_NOTE = {
  growth: 'Fair prices, new locations, more advertising. Little is left for the owners for now.',
  balanced: 'Grow at a steady pace and pay the owners a part of the profit.',
  profit: 'Higher prices, lower costs. The owners are paid well, rivals grow faster.',
};
const upset = (c: Company) => [c.ceo, ...Object.values(c.hq.exec)].filter((p) => p && p.warn > 0).length;

export function HqRoom({ id = '' }: { id?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const make = !!c && c.sector !== 'holding';
  const idle = !!c && floor(c, 'lab') > 0 && !c.hq.lab && !c.ceo && LABS.some((l) => l.ind === c.sector && !c.hq.done.includes(l.id) && l.floor <= floor(c, 'lab') && l.cost < c.books.cash);
  const tabs: TabDef[] = [
    { id: 'office', name: 'Office', icon: 'elevator' },
    { id: 'team', name: 'Executives', icon: 'users-four', dot: c ? upset(c) : 0 },
    ...(make ? ([{ id: 'lab', name: 'Products', icon: 'lightbulb', dot: idle ? 1 : 0 }, { id: 'brand', name: 'Brand', icon: 'megaphone' }] as TabDef[]) : []),
    { id: 'money', name: 'Money', icon: 'chart-donut' },
  ];
  const tab = useTab(tabs);
  if (!c || c.dead) return <Room tone="r-hq" title="Head office"><Empty icon="building-office" title="This company is gone" /></Room>;
  return (
    <Room
      tone="r-hq" title={c.name} sub={c.hq.site ? SITE[c.hq.site].name : 'No head office yet'} tabs={tabs}
      left={<button type="button" aria-label={`About ${c.name}`} onClick={() => room('company', c.id)}><Logo c={c} s={42} /></button>}
    >
      {tab === 'office' && <Office g={g} c={c} />}
      {tab === 'team' && <Team g={g} c={c} />}
      {tab === 'lab' && <Lab g={g} c={c} />}
      {tab === 'brand' && <Brand g={g} c={c} />}
      {tab === 'money' && <Money g={g} c={c} />}
    </Room>
  );
}

/** Something that only works with a floor of its own: says so and offers the way there. */
export function Need({ c, f, title, children }: { c: Company; f: string; title: string; children: Kids }) {
  const h = useHere();
  const d = FLOOR[f];
  return (
    <div class="panel stitch need">
      <Icon n={d.icon as Glyph} s={42} class="gold" />
      <b class="t17">{title}</b>
      <p class="dim">{children}</p>
      {c.hq.site
        ? <Btn icon="hammer" onClick={() => run(() => buyFloor(c, f), 'build')}>Build the floor for {money(d.cost[0])}</Btn>
        : <Btn icon="building-office" onClick={() => setTab(h.key, 'office')}>Find an office first</Btn>}
    </div>
  );
}

// ---------- the building ----------
const LINK: Record<string, [string, string]> = { finance: ['money', 'Look at the books'], marketing: ['brand', 'Plan campaigns'], lab: ['lab', 'Visit the lab'], exec: ['team', 'Meet the executives'] };
function Office({ g, c }: P) {
  const [at, setAt] = useState('lobby');
  const l = at === 'lobby' ? (c.hq.site ? 2 : 0) : floor(c, at);
  return (
    <>
      <Picture k={[c.id, at, l, c.color, c.glyph, Object.keys(c.hq.exec).length].join()} make={() => floorShot(c, at, l)} />
      <div class="lift" role="radiogroup" aria-label="Floors">
        {[{ id: 'lobby', name: 'Lobby', icon: 'door-open' }, ...FLOORS].map((f) => {
          const n = f.id === 'lobby' ? 0 : floor(c, f.id);
          return (
            <button type="button" role="radio" key={f.id} aria-checked={at === f.id} aria-label={n ? `${f.name}, level ${n}` : f.name} class={f.id !== 'lobby' && !n ? 'none' : ''} onClick={() => run(() => { setAt(f.id); }, 'key')}>
              <span class="key"><Icon n={f.icon as Glyph} s={21} /></span>
              <span class="lamps" aria-hidden="true">{f.id !== 'lobby' && [1, 2, 3].map((i) => <i key={i} class={i <= n ? 'on' : ''} />)}</span>
            </button>
          );
        })}
      </div>
      {c.hq.site && <Meet k="hq" />}
      <div class="pad">{at === 'lobby' ? <Lobby g={g} c={c} /> : <Dept key={at} c={c} id={at} />}</div>
    </>
  );
}
function Dept({ c, id }: { c: Company; id: string }) {
  const h = useHere();
  const f = FLOOR[id];
  const l = floor(c, id);
  const full = !!c.hq.site && slotsUsed(c) >= slotsOf(c.hq.site);
  const poor = l < 3 && c.books.cash < f.cost[l];
  return (
    <>
      <div class="row between top">
        <div>
          <h2 class="t24 w8">{f.name}</h2>
          <p class="dim">{f.note}</p>
        </div>
        <div class="right" style={{ flex: 'none' }}>
          <span class="t12 dim">{l ? 'Costs a week' : 'Empty floor'}</span>
          {l > 0 && <b class="t17 num" style={{ display: 'block' }}>{money(f.run[l - 1])}</b>}
        </div>
      </div>
      <ol class="tiers">
        {f.gives.map((t, i) => (
          <li key={t} class={i < l ? 'on' : i === l ? 'soon' : ''}>
            <span class="lamp">{i < l ? <Icon n="check" s={15} /> : i + 1}</span>
            <span class="grow">{t}</span>
            {i >= l && <span class="right"><b class="num">{money(f.cost[i])}</b><span class="t12 dim3 num">{money(f.run[i])} a week</span></span>}
          </li>
        ))}
      </ol>
      {l < 3 && c.hq.site && !full && (
        <Btn
          wide size="big" icon={l ? 'caret-double-right' : 'hammer'} sub={poor ? `${c.name} has ${money(c.books.cash)}` : undefined}
          onClick={() => run(() => buyFloor(c, id), 'build') && toast(l ? `${f.name} has grown` : `${f.name} moves in`, 'good')}
        >
          {l ? 'Extend' : 'Build'} for {money(f.cost[l])}
        </Btn>
      )}
      {!c.hq.site && <p class="panel tight row t14"><Icon n="info" s={20} class="gold" /><span class="grow">Departments need an address. Look at the offices in the lobby.</span></p>}
      {full && l < 3 && <p class="panel tight warn row t14"><Icon n="warning" s={20} class="warn" /><span class="grow">Every room in this building is taken. A larger office has space for more.</span></p>}
      {(l > 0 && (LINK[id] || id === 'deals')) && (
        <Btn wide kind="dark" icon="arrow-right" onClick={() => (id === 'deals' ? room('deals') : setTab(h.key, LINK[id][0]))}>{id === 'deals' ? 'See who is for sale' : LINK[id][1]}</Btn>
      )}
      {l > 0 && (
        <Btn
          kind="quiet" size="small"
          onClick={() => ask({ tone: 'r-hq', title: l > 1 ? `Shrink ${f.name}?` : `Close ${f.name}?`, body: `Saves ${money(f.run[l - 1] - (l > 1 ? f.run[l - 2] : 0))} a week. The money for building it does not come back.`, yes: l > 1 ? 'Shrink' : 'Close', bad: true, go: () => run(() => dropFloor(c, id), 'close') })}
        >
          {l > 1 ? 'Go back one level' : 'Close this floor'}
        </Btn>
      )}
    </>
  );
}
function Lobby({ g, c }: P) {
  const s = c.hq.site ? SITE[c.hq.site] : null;
  const used = slotsUsed(c);
  const max = s ? slotsOf(s.id) : 0;
  const taken = takenSites(g);
  const offices = SITES.filter((o) => o.kind === 'office' && !taken.has(o.id)).sort((a, b) => a.size - b.size);
  const list = [...c.units].sort((a, b) => (a.last?.profit ?? 0) - (b.last?.profit ?? 0));
  return (
    <>
      {s ? (
        <div>
          <div class="lead">
            <div class="grow">
              <span class="t13 dim w6">{AREAS[s.area].name}</span>
              <div class="t24 w8">{used} of {max} rooms used</div>
            </div>
            <div class="right"><span class="t12 dim">Head office a week</span><b class="t17 num" style={{ display: 'block' }}>{money(hqRun(g, c))}</b></div>
          </div>
          <div style={{ marginTop: '10px' }}><Bar v={used / max} tone={used >= max ? 'warn' : undefined} /></div>
        </div>
      ) : (
        <div class="panel stitch">
          <b class="t17">No head office yet</b>
          <p class="dim" style={{ marginTop: '3px' }}>{c.units.length ? `The paperwork lies in a drawer at ${c.units[0].kind === 'airline' ? 'the airport' : SITE[c.units[0].site].name}. ` : ''}With an office you get departments: people who hire, count, advertise and invent for you.</p>
        </div>
      )}
      <Facts items={[['Cash', money(c.books.cash)], ['Last week', money(c.wkOp[c.wkOp.length - 1] ?? 0)], ['Worth', money(cap(g, c))]]} />
      {c.sector !== 'holding' && (
        <>
          <H side={list.length > 5 ? `${list.length} in all` : undefined}>Places</H>
          <div class="list">
            {list.slice(0, 5).map((u) => <PlaceRow key={u.id} g={g} c={c} u={u} plain />)}
            {!list.length && <Li onClick={() => look('free')}><Icon n="map-pin" s={26} class="gold" /><span class="grow"><b>Open the first one</b><span class="t13 dim" style={{ display: 'block' }}>Free addresses are on the map</span></span></Li>}
            {list.length > 5 && <Li onClick={() => room('places', c.id)}><Icon n="storefront" s={24} class="gold" /><b class="grow">All {list.length} places</b></Li>}
          </div>
        </>
      )}
      <div class="two">
        <Btn kind="dark" icon="chart-pie-slice" onClick={() => room('company', c.id)}>Owners, value</Btn>
        <Btn kind="dark" icon="pencil-simple" onClick={() => sheet('brand', c.id)}>Name, logo</Btn>
      </div>
      <H side="rent a week">{s ? 'Move to another office' : 'Offices to let'}</H>
      <div class="list">
        {offices.slice(0, s ? 13 : 4).map((o) => (
          <Li key={o.id} onClick={() => sheet('move', o.id, c.id)}>
            <Icon n="building-office" s={26} class={slotsOf(o.id) > max ? 'gold' : 'dim3'} />
            <span class="grow"><b class="cut" style={{ display: 'block' }}>{o.name}</b><span class="t13 dim">{AREAS[o.area].name}, room for {slotsOf(o.id)}</span></span>
            <b class="num t14">{money(rentFor(g, o.id))}</b>
          </Li>
        ))}
        {!s && offices.length > 4 && <Li onClick={() => look('office')}><Icon n="map-trifold" s={24} class="gold" /><b class="grow">All {offices.length} on the map</b></Li>}
      </div>
    </>
  );
}
/** Signing a lease for an office. id = site, arg = company */
export function MoveSheet({ id = '', arg = '' }: { id?: string; arg?: string }) {
  const g = useGame();
  const s = SITE[id];
  const c = g.cos[arg];
  if (!s || !c) return null;
  const was = c.hq.site ? SITE[c.hq.site] : null;
  const x = moveCost(id);
  const small = slotsUsed(c) > slotsOf(id);
  return (
    <Sheet
      tone="r-hq" title={s.name} sub={`Office in ${AREAS[s.area].name}`} left={<Logo c={c} s={44} />}
      foot={
        <Btn
          size="big" wide icon="signature" disabled={small} sound={null}
          onClick={() => {
            if (!run((gg) => moveHq(gg, c, id), 'sign')) return;
            const there = layers.value.some((l) => !l.out && l.k === 'hq' && l.id === c.id);
            closeSheets();
            if (!there) room('hq', c.id);
            toast(`${c.name} has a new address`, 'good');
          }}
        >
          Sign for {money(x)}
        </Btn>
      }
    >
      {s.note && <p class="dim">{s.note}</p>}
      <table class="stmt">
        <thead><tr><th scope="col"><span class="sr">What</span></th><th scope="col">{was ? 'Now' : ''}</th><th scope="col">Here</th></tr></thead>
        <tbody>
          <tr><td>Room for departments</td><td>{was ? slotsOf(was.id) : ''}</td><td class={cx('w7', was && (slotsOf(id) > slotsOf(was.id) ? 'good' : 'bad'))}>{slotsOf(id)}</td></tr>
          <tr><td>Rent a week</td><td>{was ? money(c.hq.rent) : ''}</td><td class="w7">{money(rentFor(g, id))}</td></tr>
          <tr class="sum"><td>Moving and furniture</td><td /><td>{money(x)}</td></tr>
        </tbody>
      </table>
      {small ? <p class="panel tight warn row t14"><Icon n="warning" s={20} class="warn" /><span class="grow">Your departments need {slotsUsed(c)} rooms. This office is too small.</span></p> : <p class="t13 dim">{c.name} has {money(c.books.cash)}.</p>}
    </Sheet>
  );
}

// ---------- executives ----------
function Team({ g, c }: P) {
  const ex = floor(c, 'exec');
  const top = boardCap(c);
  const hired = EXEC.filter((r) => c.hq.exec[r]);
  const free = Math.max(0, spare(c));
  const cdo = c.hq.exec.cdo;
  return (
    <div class="pad">
      {c.ceo ? (
        <>
          <button type="button" class="panel stitch" onClick={() => sheet('exec', c.id, 'ceo')}>
            <Seat p={c.ceo} title={`Chief executive since ${dateOf(c.ceo.since).short}`} big />
          </button>
          <H>Direction</H>
          <Seg label="Direction" accent v={c.stance} items={STANCES} onPick={(s) => run(() => setStance(c, s), null)} />
          <p class="t13 dim">{STANCE_NOTE[c.stance]}</p>
        </>
      ) : (
        <div class="panel stitch stack g3">
          <div class="row" style={{ gap: '14px' }}>
            <Face f={g.you.face} s={62} />
            <span class="grow"><b class="t17">You run {c.name}</b><span class="t13 dim" style={{ display: 'block' }}>{hired.length ? 'Executives take work off your desk. Everything else comes to you.' : 'Every decision lands on your desk.'}</span></span>
          </div>
          {ex > 0 && <Btn kind="dark" icon="crown-simple" onClick={() => sheet('hire', c.id, 'ceo')}>Hand over to a chief executive</Btn>}
        </div>
      )}
      <div class="panel">
        <Dial
          name="Your salary a week" value={money(c.salary)} label="Your salary" v={Math.min(c.salary, top)} min={0} max={top} step={50} text={money(c.salary, true)} onInput={(v) => run(() => setSalary(c, v), null)}
          note={c.salary ? `${money(c.salary * 0.75)} reach your private account after tax. The board allows ${money(top)}.` : `The board allows up to ${money(top)}. It rises with sales and profit.`}
        />
      </div>
      <H side={ex ? `${hired.length} of 5 seats taken` : undefined}>Executives</H>
      {!ex && <Need c={c} f="exec" title="Nowhere to sit">Executives expect a door they can close. With an executive floor you can hire people who run a part of the company on their own.</Need>}
      <div class="list">
        {EXEC.map((r) => {
          const p = c.hq.exec[r];
          if (!p) {
            return (
              <Li key={r} go={false}>
                <span class="seat"><Icon n={ROLES[r].icon as Glyph} s={24} /></span>
                <span class="grow"><b>{ROLES[r].name}</b><span class="t13 dim" style={{ display: 'block' }}>{ROLES[r].note}</span></span>
                {ex > 0 && <Btn size="small" onClick={() => sheet('hire', c.id, r)}>Hire</Btn>}
              </Li>
            );
          }
          return (
            <Li key={r} go={false}>
              <button type="button" class="grow" aria-label={`${ROLES[r].name}: ${p.name}`} onClick={() => sheet('exec', c.id, r)}><Seat p={p} title={ROLES[r].name} /></button>
              <Switch on={!!c.hq.free[r]} label={`${p.name} decides alone`} onFlip={(v) => run(() => setFree(c, r, v), null)} />
            </Li>
          );
        })}
      </div>
      {hired.length > 0 && <p class="t13 dim">The switch decides whether they act on their own or only when a chief executive tells them to.</p>}
      {(cdo || c.ceo) && (
        <div class="panel">
          <Dial
            name="Budget for new locations" value={money(c.budget)} label="Budget for growth" v={Math.min(c.budget, Math.max(free, c.budget))} min={0} max={Math.max(1000, free, c.budget)} step={1000} log text={money(c.budget, true)} onInput={(v) => run(() => setBudget(c, v), null)}
            note={c.ceo ? `${c.ceo.name.split(' ')[0]} sets a new budget every quarter.` : `${cdo!.name.split(' ')[0]} may spend this without asking you.`}
          />
        </div>
      )}
      {c.log.length > 0 && (
        <>
          <H>What happened here</H>
          <ol class="diary">
            {c.log.slice(0, 10).map((x, i) => <li key={i}><span class="dim3 t12">{dateOf(x.w).short}</span><span class="t14">{x.t}{x.by && <span class="dim">, {x.by}</span>}</span></li>)}
          </ol>
        </>
      )}
    </div>
  );
}
function Seat({ p, title, big }: { p: Person; title: string; big?: boolean }) {
  return (
    <span class="row" style={{ gap: '12px' }}>
      <Face f={p.face} s={big ? 62 : 44} wear={wearOf(p.role)} />
      <span class="grow">
        <b class={cx('cut', big && 't17')} style={{ display: 'block' }}>{p.name}</b>
        <span class="t13 dim" style={{ display: 'block' }}>{title}</span>
      </span>
      <span class="row t12 dim" style={{ gap: '4px' }}><Icon n={moodIcon(p.mood)} s={18} class={p.mood > 0.6 ? 'good' : p.mood > 0.4 ? 'warn' : 'bad'} />{big && moodWord(p.mood)}</span>
    </span>
  );
}
/** One executive. id = company, arg = role */
export function ExecSheet({ id = '', arg = 'coo' }: { id?: string; arg?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const r = arg as Role;
  const p = r === 'ceo' ? c?.ceo : c?.hq.exec[r];
  if (!c || !p) return <Sheet tone="r-hq" title={ROLES[r].name} sub="The chair is empty"><p class="dim">Nobody holds this job at the moment.</p></Sheet>;
  const first = p.name.split(' ')[0];
  return (
    <Sheet tone="r-hq" title={ROLES[r].name} sub={ROLES[r].note} left={<Logo c={c} s={42} />}>
      <PersonCard p={p} c={c} u={null} onFire={() => { if (run((gg) => fireExec(gg, c, r), 'close')) back(); }}>
        {r !== 'ceo' && (
          <div class="row between">
            <span><b class="t14">Decides alone</b><span class="t13 dim" style={{ display: 'block' }}>{c.hq.free[r] ? `${first} acts without asking you` : `${first} waits for a chief executive`}</span></span>
            <Switch on={!!c.hq.free[r]} label="Decides alone" onFlip={(v) => run(() => setFree(c, r, v), null)} />
          </div>
        )}
        {r !== 'ceo' && !c.ceo && (
          <Btn
            kind="dark" icon="crown-simple"
            onClick={() => ask({ tone: 'r-hq', title: `Make ${first} chief executive?`, body: `${first} takes over every decision at ${c.name}, for ${money(p.pay * 1.7)} a week. You set the direction and watch as owner. The old job becomes free.`, yes: 'Hand over', icon: 'crown-simple', go: () => { if (run(() => promote(c, r), 'level')) { back(); toast(`${p.name} runs ${c.name} now`, 'good'); } } })}
          >
            Make {first} chief executive
          </Btn>
        )}
      </PersonCard>
    </Sheet>
  );
}

// ---------- new products ----------
function Lab({ g, c }: P) {
  const l = floor(c, 'lab');
  const all = LABS.filter((x) => x.ind === c.sector);
  const now = c.hq.lab ? LAB[c.hq.lab.id] : null;
  const done = all.filter((x) => c.hq.done.includes(x.id));
  const open = all.filter((x) => !c.hq.done.includes(x.id) && x.id !== now?.id).sort((a, b) => a.floor - b.floor || a.cost - b.cost);
  const cpo = c.hq.exec.cpo && c.hq.free.cpo ? c.hq.exec.cpo : c.ceo;
  return (
    <div class="pad">
      {!l ? (
        <Need c={c} f="lab" title="Ideas need a room">A product lab turns money and patience into things that your rivals do not have.</Need>
      ) : now && c.hq.lab ? (
        <div class="panel stitch row" style={{ gap: '16px' }}>
          <Ring v={1 - c.hq.lab.left / c.hq.lab.total} s={92} w={7}><Icon n={now.icon as Glyph} s={42} class="gold" /></Ring>
          <div class="grow">
            <span class="t13 dim w6">In the lab</span>
            <b class="t20 w7" style={{ display: 'block' }}>{now.name}</b>
            <span class="t14 dim">{now.note}</span>
            <b class="t14 gold" style={{ display: 'block', marginTop: '4px' }}>{weeks(c.hq.lab.left)} to go</b>
          </div>
        </div>
      ) : (
        <p class="panel tight row t14"><Icon n="lightbulb" s={24} class="gold" /><span class="grow"><b>The lab is waiting.</b> Choose what your people work on next.</span></p>
      )}
      {cpo && <p class="t13 dim row"><Face f={cpo.face} s={26} />{cpo.name} starts projects when there is money to spare.</p>}
      {open.length > 0 && <H>Ideas</H>}
      <div class="stack">
        {open.map((x) => {
          const shut = l < x.floor;
          return (
            <div class={cx('panel tight idea', shut && 'shut')} key={x.id}>
              <span class="seat"><Icon n={x.icon as Glyph} s={26} /></span>
              <div class="grow">
                <b>{x.name}</b>
                <p class="t13 dim">{x.note}</p>
                <span class="t12 dim3 row" style={{ gap: '4px' }}><Icon n="hourglass" s={13} />{weeks(labWeeks(g, c, x))}</span>
              </div>
              {shut && l > 0
                ? <span class="t12 dim3 right row" style={{ gap: '4px' }}><Icon n="lock-simple" s={14} />Lab level {x.floor}</span>
                : <Btn size="small" disabled={!l || !!c.hq.lab} onClick={() => run((gg) => startLab(gg, c, x.id), 'build')}>{money(x.cost)}</Btn>}
            </div>
          );
        })}
      </div>
      {done.length > 0 && (
        <>
          <H side={`${done.length} of ${all.length}`}>Finished</H>
          <div class="list">{done.map((x) => <Li key={x.id}><Icon n={x.icon as Glyph} s={24} class="gold" /><span class="grow"><b>{x.name}</b><span class="t13 dim" style={{ display: 'block' }}>{x.note}</span></span><Icon n="check-circle" s={20} class="good" /></Li>)}</div>
        </>
      )}
    </div>
  );
}

// ---------- the name ----------
const REP = ['People warn each other', 'Mixed stories', 'Well liked', 'Loved by the city'];
function Brand({ g, c }: P) {
  const m = floor(c, 'marketing');
  const total = CAMPAIGNS.reduce((t, k) => t + campCost(g, c, k.id, c.hq.camp[k.id] ?? 0), 0);
  const cmo = c.hq.exec.cmo && c.hq.free.cmo ? c.hq.exec.cmo : c.ceo;
  const rivals = live(g).filter((x) => x.sector === c.sector && avg(x.wkRev, 8) > 0).sort((a, b) => avg(b.wkRev, 8) - avg(a.wkRev, 8));
  const all = rivals.reduce((t, x) => t + avg(x.wkRev, 8), 0);
  const shown = rivals.slice(0, 5);
  if (rivals.includes(c) && !shown.includes(c)) shown[4] = c;
  return (
    <div class="pad">
      <div class="lead">
        <div class="grow">
          <span class="t13 dim w6">Know the name</span>
          <div class="t40 w8 num">{pct(c.brand)}</div>
          <span class="t13 dim">of all New Yorkers. {REP[Math.min(3, Math.floor(c.rep * 4))]}.</span>
        </div>
        <Logo c={c} s={76} />
      </div>
      <Bar v={c.brand} />
      <div class="two">
        <Btn kind="dark" size="small" icon="microphone-stage" disabled={g.you.time < 1} onClick={() => run((gg) => { toast(meet(gg, 'press', c), 'good'); }, 'good')}>Press lunch, 1 hour</Btn>
        <Btn kind="dark" size="small" icon="pencil-simple" onClick={() => sheet('brand', c.id)}>Name, logo</Btn>
      </div>
      {m ? (
        <>
          <H side={total ? `${money(total)} a week` : 'nothing running'}>Campaigns in the whole city</H>
          {cmo && <p class="t13 dim row"><Face f={cmo.face} s={26} />{cmo.name} plans these and may change them.</p>}
          <div class="list">
            {CAMPAIGNS.map((k) => {
              const v = c.hq.camp[k.id] ?? 0;
              return (
                <div class="li promo" key={k.id}>
                  <Icon n={k.icon as Glyph} s={26} class={v ? 'gold' : 'dim3'} />
                  <span class="grow"><b>{k.name}</b><span class="t13 dim" style={{ display: 'block' }}>{v ? `${money(campCost(g, c, k.id, v))} a week` : k.note}</span></span>
                  <span style={{ width: '132px', flex: 'none' }}><Levels v={v} label={k.name} onPick={(n) => run(() => setCampaign(c, k.id, n), null)} /></span>
                </div>
              );
            })}
          </div>
        </>
      ) : <Need c={c} f="marketing" title="Tell the whole city">Flyers reach one street. A marketing floor buys posters in every subway station and the screens on Times Square.</Need>}
      <H side="share of sales">{WORDS[c.sector as Industry].units.replace(/^./, (x) => x.toUpperCase())} in New York</H>
      <div class="panel"><Ranked of={all} d={shown.map((x) => ({ key: x.id, v: avg(x.wkRev, 8), name: <span class="row" style={{ gap: '7px' }}><Logo c={x} s={22} /><span class={x.id === c.id ? 'w7' : ''} style={x.id === c.id ? { color: 'var(--text)' } : {}}>{x.id === c.id ? 'You' : x.name}</span></span> }))} /></div>
    </div>
  );
}
