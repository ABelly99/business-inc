/** The airline: map, routes, aircraft, what passengers get on board. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { unitOf } from '../../app/play';
import { askBank } from '../../app/go';
import { back, run, sheet, toast, useGame } from '../../app/state';
import type { Glyph } from '../../data/glyphs';
import { buyPlane, dropPlane, dropRoute, gatesNeeded, leaseCost, leasePlane, openRoute, planeExit, rewrite, setGates, setRoute, tune } from '../../sim/actions';
import { bestRoutes, flightsOf } from '../../sim/auto';
import { TRAINING } from '../../sim/core';
import { planeGain } from '../../sim/delegate';
import { CABINS, CITY, KM, PLANE, PLANES, refFare } from '../../sim/data/offers';
import { airHours, around, cloneUnit, GATE_FLIGHTS, GATE_RENT, LOUNGE, reaches, rotation, settled, tripsPerWeek } from '../../sim/eval';
import { money, pct } from '../../sim/say';
import type { Company, Game, UnitOf } from '../../sim/types';
import { ask } from '../kit/ask';
import { Bar, Btn, cx, H, Icon, KV, Num, Seg } from '../kit/base';
import { Facts } from '../kit/parts';
import { Dial } from '../kit/slider';
import { Sheet } from '../kit/shell';
import { SkyMap } from '../kit/skymap';

type Air = UnitOf<'airline'>;
const HOURS_FREE = 6;
const inHours = (n: number) => `${n} ${n === 1 ? 'hour' : 'hours'}`;
const LOUNGES = ['None', 'Quiet room', 'Lounge', 'Grand lounge'];
const PlaneArt = ({ t, big }: { t: string; big?: boolean }) => <span class={cx('planeart', big && 'big')} style={{ backgroundImage: `url(./art/plane-${t}.webp)` }} />;

export function AirOffer({ g, c, u }: { g: Game; c: Company; u: Air }) {
  const hours = airHours(c, u.cfg);
  const types = PLANES.filter((p) => hours[p.id]?.[1]);
  const ideas = useMemo(() => {
    const out = types.flatMap((p) => (hours[p.id][1] - hours[p.id][0] > HOURS_FREE ? bestRoutes(g, c, u, p.id, 3) : []));
    return out.filter((r) => r.gain > 0).sort((a, b) => b.gain - a.gain).filter((r, i, l) => l.findIndex((q) => q.city === r.city) === i).slice(0, 3);
  }, [g.week, u.cfg.planes.length, flightsOf(u)]);
  const list = Object.entries(u.cfg.routes).sort((a, b) => b[1].profit - a[1].profit);
  const need = gatesNeeded(u);
  return (
    <>
      <SkyMap u={u} ideas={ideas.map((r) => r.city)} onPick={(id) => sheet('route', u.id, id)} />
      {ideas.length > 0 && (
        <>
          <H side="aircraft have free hours">Worth a look</H>
          <div class="shelf">
            {ideas.map((r) => (
              <button type="button" class="card act" key={r.city} onClick={() => sheet('route', u.id, r.city)}>
                <Icon n="airplane-takeoff" s={28} class="gold" />
                <b>{CITY[r.city].name}</b>
                <span class="t12 dim">{r.n === 1 ? 'One flight' : `${r.n} flights`}, about <b class="good">{money(r.gain)}</b> a week</span>
              </button>
            ))}
          </div>
        </>
      )}
      <H side={`${flightsOf(u)} flights a week`}>Routes</H>
      <div class="list">
        {list.map(([id, r]) => (
          <button type="button" class="li" key={id} onClick={() => sheet('route', u.id, id)}>
            <span class="grow">
              <span class="row between"><b>{CITY[id].name}</b><b class={cx('num t14', r.profit < 0 ? 'bad' : r.profit > 0 && 'good')}>{r.pax ? money(r.profit) : 'New'}</b></span>
              <span class="row between t12 dim"><span>{r.n} a week, {PLANE[r.t].name.replace(' turboprop', '')}</span><span>{r.pax ? `${pct(r.lf)} full` : 'starts this week'}</span></span>
              <span style={{ display: 'block', marginTop: '6px' }}><Bar v={r.lf} thin tone={r.pax && r.lf < 0.6 ? 'bad' : undefined} /></span>
            </span>
            <Icon n="caret-right" s={14} class="go" />
          </button>
        ))}
        {!list.length && <p class="t14 dim" style={{ padding: '14px' }}>No routes yet. Tap a city on the map.</p>}
      </div>
      <Btn kind="dark" wide icon="calendar-check" sub="An evening with the planners, 1 hour" disabled={g.you.time < 1} onClick={() => { if (run((gg) => rewrite(gg, c, u), 'good')) toast('The new timetable starts on Monday', 'good'); }}>Write a better timetable</Btn>
      <H side="time in the air">Aircraft</H>
      <div class="stack">
        {types.map((p) => {
          const n = u.cfg.planes.filter((x) => x.t === p.id).length;
          const [used, all] = hours[p.id];
          return (
            <button type="button" class="panel tight" key={p.id} onClick={() => sheet('plane', u.id, p.id)}>
              <span class="row" style={{ gap: '12px' }}>
                <PlaneArt t={p.id} />
                <span class="grow">
                  <span class="row between"><b>{p.name}</b><b class="t20 num">{n}</b></span>
                  <span style={{ display: 'block', margin: '6px 0 4px' }}><Bar v={used / all} tone={used > all * 1.001 ? 'bad' : undefined} /></span>
                  <span class="t12 dim">{used > all * 1.001 ? `${inHours(Math.ceil(used - all))} too many: flights will be cancelled` : `${inHours(Math.floor(all - used))} free every week`}</span>
                </span>
              </span>
            </button>
          );
        })}
        <div class="shelf">
          {PLANES.filter((p) => !types.includes(p)).map((p) => (
            <button type="button" class="card" key={p.id} style={{ width: '158px' }} onClick={() => sheet('plane', u.id, p.id)}>
              <span class="art planebg" style={{ backgroundImage: `url(./art/plane-${p.id}.webp)` }} />
              <b>{p.name}</b>
              <span class="t12 dim">{p.seats} seats, {p.range.toLocaleString('en-US')} km</span>
              <span class="t12 w6" style={{ padding: '0 10px' }}>{money(p.lease)} a week</span>
            </button>
          ))}
        </div>
      </div>
      <H>On board</H>
      <Seg label="Cabin" v={u.cfg.cabin} onPick={(v) => run(() => tune(u, 'cabin', v), null)} items={CABINS.map((b, i) => ({ id: i as 0 | 1 | 2, name: b.name }))} />
      <p class="t13 dim">{CABINS[u.cfg.cabin].note}. It costs {CABINS[u.cfg.cabin].pax < 1 ? 'half as much' : CABINS[u.cfg.cabin].pax > 1 ? 'almost twice as much' : 'the usual'} per passenger.</p>
      <H>Before the flight</H>
      <Seg label="Lounge" v={u.cfg.lounge} onPick={(v) => run(() => tune(u, 'lounge', v), null)} items={LOUNGES.map((n, i) => ({ id: i, name: n }))} />
      <p class="t13 dim">{u.cfg.lounge ? `${money(LOUNGE[u.cfg.lounge])} a week. Business travellers notice.` : 'Passengers sit at the gate like everybody else.'}</p>
      <div class="panel">
        <Dial name="Gates at JFK" value={u.cfg.gates} label="Gates" v={u.cfg.gates} min={1} max={Math.max(8, need + 3)} step={1} marks={[need]} onInput={(v) => run(() => setGates(c, u, v), null)} note={u.cfg.gates < need ? `${flightsOf(u)} flights need ${need} gates. Delays cost you passengers.` : `One gate handles ${GATE_FLIGHTS} flights a week for ${money(GATE_RENT)}.`} />
      </div>
    </>
  );
}

/** One city: new or already flown. id = unit, arg = city. */
export function RouteSheet({ id = '', arg = '' }: { id?: string; arg?: string }) {
  const g = useGame();
  const x = unitOf(g, id);
  const u = x?.u.kind === 'airline' ? x.u : null;
  const c = x?.c as Company;
  const had = u?.cfg.routes[arg];
  const types = u ? PLANES.filter((p) => u.cfg.planes.some((q) => q.t === p.id) && reaches(p.id, arg)).map((p) => p.id) : [];
  const idea = useMemo(() => {
    if (!u || had) return null;
    let best = null as null | { t: string; n: number; fare: number; gain: number };
    for (const t of types) {
      const r = bestRoutes(g, c, u, t, 40).find((q) => q.city === arg);
      if (r && (!best || r.gain > best.gain)) best = r;
    }
    return best;
  }, [arg, u?.cfg.planes.length]);
  const [t, setT] = useState(had?.t ?? idea?.t ?? types[0] ?? 'prop');
  const hrs = u ? airHours(c, u.cfg) : {};
  const free = (hrs[t]?.[1] ?? 0) - (hrs[t]?.[0] ?? 0) + (had && had.t === t ? had.n * rotation(c, t, arg) : 0);
  const max = reaches(t, arg) ? Math.min(60, Math.floor(free / rotation(c, t, arg) + 1e-6)) : 0;
  const [n0, setN] = useState(had?.n ?? idea?.n ?? 3);
  const [fare, setFare] = useState(had?.fare ?? idea?.fare ?? 1);
  const n = had ? had.n : Math.max(1, Math.min(n0, Math.max(1, max)));
  const f = had ? had.fare : fare;
  const ar = useMemo(() => (u ? around(g, c, u) : null), [g.week, id]);
  const now = useMemo(() => (u && ar ? settled(g, c, u, 4, ar).profit : 0), [g.week, id]);
  if (!u || !ar || !CITY[arg]) return null;
  const city = CITY[arg];
  const plan = cloneUnit(u);
  if (!had && types.length && max > 0) openRoute(g, plan, arg, t, n, f);
  const e = types.length ? settled(g, c, plan, 4, ar) : null;
  const r = e?.routes?.[arg];
  const change = (p: { n?: number; fare?: number; t?: string }) => {
    if (had) run(() => setRoute(u, arg, p), null);
    else {
      if (p.n) setN(p.n);
      if (p.fare) setFare(p.fare);
      if (p.t) setT(p.t);
    }
  };
  const far = !types.length;
  const biz = pct(city.biz);
  return (
    <Sheet
      tone="r-airline" title={city.name} sub={`${city.country}, ${KM[arg].toLocaleString('en-US')} km`}
      foot={
        far ? <Btn wide icon="airplane-tilt" onClick={() => { back(); sheet('plane', u.id, PLANES.find((p) => reaches(p.id, arg))?.id); }}>See an aircraft that reaches it</Btn>
        : had ? <Btn kind="quiet" wide icon="x" onClick={() => ask({ tone: 'r-airline', title: `Stop flying to ${city.name}?`, body: `${had.n} flights a week become free for another city. People will have to get to know the route again if you come back.`, yes: 'Stop the route', bad: true, go: () => { back(); run(() => dropRoute(u, arg), 'close'); } })}>Stop flying to {city.name}</Btn>
        : max < 1 ? <Btn wide icon="airplane-tilt" onClick={() => { back(); sheet('plane', u.id, t); }}>All aircraft are busy: get one more</Btn>
        : <Btn size="big" wide icon="airplane-takeoff" onClick={() => { if (run((gg) => openRoute(gg, u, arg, t, n, f), 'sign')) { toast(`${city.name} is on the timetable`, 'good'); back(); } }}>Fly {n} times a week</Btn>
      }
    >
      <Facts items={[['Travellers', `${Math.round((city.dem * 1.35) / 100) / 10}k a week`], ['On business', biz], ['Usual fare', money(refFare(arg))]]} />
      {far ? (
        <p class="panel row"><Icon n="gas-pump" s={26} class="warn" /><span>Your aircraft would have to turn around over the water. {city.name} needs a range of {KM[arg].toLocaleString('en-US')} km.</span></p>
      ) : (
        <>
          {types.length > 1 && <Seg accent label="Aircraft" v={had?.t ?? t} onPick={(v) => { const m = tripsPerWeek(c, v, arg); change({ t: v, n: Math.max(1, Math.min(n, m * u.cfg.planes.filter((p) => p.t === v).length)) }); }} items={types.map((k) => ({ id: k, name: `${PLANE[k].name.split(' ')[0]}, ${PLANE[k].seats} seats` }))} />}
          <div class="panel stack">
            <Dial name="Flights a week" value={n} label="Flights a week" v={n} min={1} max={Math.max(1, max, n)} step={1} onInput={(v) => change({ n: v })} note={max < 1 ? 'No free aircraft at the moment' : `One ${PLANE[had?.t ?? t].name.split(' ')[0]} can go ${tripsPerWeek(c, had?.t ?? t, arg)} times a week`} />
            <Dial name="Fare" value={money(refFare(arg) * f)} label="Fare" text={money(refFare(arg) * f)} v={f} min={0.6} max={1.9} step={0.02} marks={[1]} onInput={(v) => change({ fare: v })} note="One way, on average. The line is the usual fare." />
          </div>
          {r && e && (
            <div class="panel">
              <KV k="Passengers a week" v={<Num v={r.pax} f="int" ms={240} />} />
              <div style={{ margin: '4px 0 8px' }}><Bar v={r.lf} tone={r.lf < 0.6 ? 'bad' : undefined} /></div>
              <KV k="Seats filled" v={pct(r.lf)} />
              <KV k="Fuel, crew and landing" v={money(r.cost)} />
              <KV sum k={had ? 'Route profit a week' : 'The airline earns more by'} v={<Num v={had ? r.profit : e.profit - now} ms={240} />} tone={(had ? r.profit : e.profit - now) < 0 ? 'bad' : 'good'} />
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

/** One type of aircraft: lease, buy, give back. */
export function PlaneSheet({ id = '', arg = 'prop' }: { id?: string; arg?: string }) {
  const g = useGame();
  const x = unitOf(g, id);
  if (x?.u.kind !== 'airline') return null;
  return <PlaneDeal c={x.c} u={x.u} arg={arg} />;
}
function PlaneDeal({ c, u, arg }: { c: Company; u: Air; arg: string }) {
  const g = useGame();
  const [how, setHow] = useState<'lease' | 'buy'>('lease');
  const p = PLANE[arg];
  const mine = u.cfg.planes.filter((q) => q.t === arg);
  const cost = how === 'lease' ? leaseCost(arg) : p.price + TRAINING;
  const short = cost - c.books.cash;
  const [gain, setGain] = useState<number | null>(null);
  // the planners need a moment, so the sheet opens first
  useEffect(() => {
    const id = setTimeout(() => setGain(planeGain({ ...g }, c, u, arg)), 380);
    return () => clearTimeout(id);
  }, [arg, u.cfg.planes.length, g.week]);
  const facts: [string, string][] = [['Seats', String(p.seats)], ['Range', `${p.range.toLocaleString('en-US')} km`], ['Fuel for 1,000 km', money(p.fuel * 1000)]];
  return (
    <Sheet
      tone="r-airline" title={p.name} sub={p.note}
      foot={
        <div class={short > 0 ? 'two' : undefined}>
          {short > 0 && <Btn kind="dark" icon="bank" onClick={() => { back(); askBank(g, c, short); }}>{money(short)} missing</Btn>}
          <Btn wide size={short > 0 ? undefined : 'big'} disabled={short > 0} icon={'handshake' as Glyph} onClick={() => { if (run((gg) => (how === 'lease' ? leasePlane(gg, c, u, arg) : buyPlane(gg, c, u, arg)), 'cash')) { toast(`Your ${p.name.split(' ')[0]} is on the apron. Now give it a route.`, 'good'); back(); } }}>{how === 'lease' ? 'Lease' : 'Buy'} for {money(cost)}</Btn>
        </div>
      }
    >
      <PlaneArt t={arg} big />
      <Facts items={facts} />
      <Seg accent label="Lease or buy" v={how} onPick={setHow} items={[{ id: 'lease', name: 'Lease' }, { id: 'buy', name: 'Buy' }]} />
      <div class="panel">
        {how === 'lease' ? (
          <>
            <KV k="Every week" v={money(p.lease)} />
            <KV k="Deposit, half a year" v={money(leaseCost(arg) - TRAINING)} />
          </>
        ) : <KV k="Price" v={money(p.price)} />}
        <KV k="Training for the crew" v={money(TRAINING)} />
        <KV sum k="Today" v={money(cost)} />
      </div>
      <div class="panel">
        <KV k="With the best timetable" v={gain === null ? <span class="dim3">The planners calculate</span> : <span class={gain + (how === 'buy' ? p.lease : 0) < 0 ? 'bad' : 'good'}><Num v={gain + (how === 'buy' ? p.lease : 0)} from={0} /> a week</span>} />
        <KV k={`In the account of ${c.name}`} v={money(c.books.cash)} />
      </div>
      {mine.length > 0 && (
        <>
          <H>In your fleet</H>
          <div class="list">
            {mine.map((q, i) => (
              <div class="li" key={q.id}>
                <Icon n="airplane-tilt" s={22} class="gold" />
                <span class="grow"><b>No. {i + 1}</b><span class="t13 dim" style={{ display: 'block' }}>{q.own ? 'Yours' : 'Leased'}, condition {pct(q.cond)}</span></span>
                <Btn size="small" kind="dark" disabled={u.cfg.planes.length < 2} onClick={() => ask({ tone: 'r-airline', title: q.own ? 'Sell this aircraft?' : 'Give this aircraft back?', body: q.own ? `A buyer pays ${money(planeExit(u, q.id))}. Its flights stop.` : `You get ${money(planeExit(u, q.id))} of the deposit back. Its flights stop.`, yes: q.own ? 'Sell' : 'Give back', bad: true, go: () => run(() => dropPlane(c, u, q.id), 'close') })}>{q.own ? 'Sell' : 'Give back'}</Btn>
              </div>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}
