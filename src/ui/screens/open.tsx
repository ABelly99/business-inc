/** Planning a new location: choose, see the forecast move, sign. */
import { useMemo, useState } from 'preact/hooks';
import { buzz } from '../../app/haptics';
import { city, refresh } from '../../app/city';
import { focusOf } from '../../app/play';
import { askBank } from '../../app/go';
import { bump, calm, now, run, sheet, toast, toMap, useGame } from '../../app/state';
import { sfx } from '../../audio/sound';
import { AREAS, SITE } from '../../city/grid';
import { billFor, openLocation, rentFor } from '../../sim/actions';
import { fly, network, startStaff, usualRate } from '../../sim/auto';
import { creditLeft } from '../../sim/bank';
import { EQUIP_NAMES, equipCost, fitCost } from '../../sim/core';
import { BEANS, CABINS, CITY, KM, PLANE, PRODUCT, PROMOS, STARS } from '../../sim/data/offers';
import { draft, trim } from '../../sim/delegate';
import { around, amenSlots, carsOf, menuSlots } from '../../sim/eval';
import { outlook } from '../../sim/forecast';
import { mine } from '../../sim/own';
import { cents, money } from '../../sim/say';
import type { Company, Industry, Unit } from '../../sim/types';
import { Btn, H, Icon, Logo, Seg, Switch } from '../kit/base';
import { AmenPick, carsFor, LevelPick, MenuPick, StarPick, StylePick } from '../kit/pickers';
import { aUnit, BillList, Outcome, TONE } from '../kit/parts';
import { Dial } from '../kit/slider';
import { Room } from '../kit/shell';
import { Sample, Scene } from '../scene/scene';
import { Teach, useLesson } from './coach';
import { cloneUnit } from '../../sim/eval';

const KIND: Record<string, Industry> = { shop: 'coffee', lot: 'hotel', garage: 'taxi', airport: 'airline' };

export function OpenRoom({ id = '' }: { id?: string }) {
  const g = useGame();
  const s = SITE[id];
  const kind = KIND[s.kind];
  const cos = mine(g).filter((c) => c.sector === kind && !c.ext && (kind !== 'airline' || !c.units.length));
  const f = focusOf(g);
  const [pick, setPick] = useState('');
  const c = cos.find((x) => x.id === pick) ?? cos.find((x) => x.id === f?.id) ?? cos[0];
  if (!c) return <NeedCompany kind={kind} site={id} />;
  return <Plan key={c.id} c={c} site={id} kind={kind} cos={cos} setCo={setPick} />;
}
const FIRM: Record<Industry, [string, string]> = {
  coffee: ['A coffee company', 'Cafés belong to a coffee company. Found one, and give it some money to start with.'],
  hotel: ['A hotel company', 'Hotels belong to their own company with its own bank account. If one of them ever fails, the others are safe.'],
  taxi: ['A taxi company', 'Depots belong to a taxi company. Your hotels and flights will send it riders.'],
  airline: ['An airline', 'An airline needs a licence, a gate and at least one leased aircraft. About $2M gets it off the ground.'],
};
function NeedCompany({ kind, site }: { kind: Industry; site: string }) {
  return (
    <Room tone={TONE[kind]} title={FIRM[kind][0]} sub={SITE[site].name} foot={<Btn size="big" wide icon="signature" onClick={() => sheet('found', kind)}>Found {FIRM[kind][0].replace(/^./, (x) => x.toLowerCase())}</Btn>}>
      <Sample kind={kind} site={site} />
      <div class="pad">
        <h2 class="t24 w8">First, a company</h2>
        <p class="dim">{FIRM[kind][1]}</p>
        <p class="dim t14">You can own it yourself, or one of your companies can own it. Money it earns goes up to its owner as dividends.</p>
      </div>
    </Room>
  );
}

function Plan({ c, site, kind, cos, setCo }: { c: Company; site: string; kind: Industry; cos: Company[]; setCo: (id: string) => void }) {
  const g = useGame();
  const s = SITE[site];
  const [u, setU] = useState<Unit>(() => {
    const d = draft(g, c, site, kind, 'classic');
    d.rent = rentFor(g, site);
    return trim(g, c, d, c.books.cash);
  });
  const [sign, setSign] = useState(false);
  const say = useLesson('plan');
  const ar = useMemo(() => around(g, c, u), [g.week, c.id]);
  const q = billFor(g, c, u);
  const o = outlook(g, c, u, ar);
  const cash = c.books.cash;
  const short = q.total - cash;
  const change = (f: (x: Unit) => void, staff = false) => {
    const n = cloneUnit(u);
    f(n);
    if (staff) n.staff.n = startStaff(c, n);
    setU(n);
  };
  const no = (t: string) => {
    toast(t, 'bad');
    sfx('no');
    buzz('no');
  };
  const mid = (o.lo + o.hi) / 2;
  const weeks = mid > 0 ? q.total / mid : 0;
  const done = () => {
    const x = cloneUnit(u);
    if (!run((gg) => openLocation(gg, c, x), null)) {
      setSign(false);
      return;
    }
    toMap();
    const gg = now();
    refresh(gg);
    setTimeout(() => {
      city?.focusSite(site, 4.4);
      sfx('build');
      toast(kind === 'airline' ? `The first flight leaves in ${q.weeks} weeks` : `Opening in ${q.weeks} weeks`, 'good');
      setTimeout(() => city?.focusSite(null), 2600);
    }, 260);
    bump();
  };
  return (
    <Room
      over={sign && <Signing name={g.you.name} what={{ coffee: 'Lease agreement', hotel: 'Deed of purchase', taxi: 'Lease agreement', airline: 'Operating licence' }[kind]} line={`${s.name}, ${AREAS[s.area].name}`} sum={q.total} onDone={done} />}
      tone={TONE[kind]} title={`New ${aUnit(kind)}`} sub={`${s.name}, ${AREAS[s.area].name}`}
      left={cos.length > 1 ? <button type="button" aria-label={`Company: ${c.name}. Change`} onClick={() => setCo(cos[(cos.indexOf(c) + 1) % cos.length].id)}><Logo c={c} s={42} /></button> : <Logo c={c} s={42} />}
      foot={
        <div class="stack">
          <Outcome o={o} />
          {short > 0 ? (
            <div class="two">
              <Btn disabled>{money(short)} missing</Btn>
              <Btn kind="dark" icon="bank" onClick={() => askBank(g, c, short)}>{creditLeft(g, c) > short ? 'Ask the bank' : 'Find money'}</Btn>
            </div>
          ) : (
            <Btn size="big" wide icon="signature" sound={null} onClick={() => { sfx('key'); setSign(true); }}>Sign for {money(q.total)}</Btn>
          )}
        </div>
      }
    >
      <Scene unit={u} c={c} plan />
      {say && <Teach say={say} />}
      <div class="pad">
        {u.kind === 'coffee' && (
          <>
            <H>Style</H>
            <StylePick v={u.cfg.style} site={site} onPick={(x) => change((n) => { if (n.kind === 'coffee') n.cfg.style = x; })} />
            <H>Interior</H>
            <LevelPick v={u.cfg.level} price={(l) => fitCost(site, l, u.cfg.style)} onPick={(l) => change((n) => { if (n.kind === 'coffee') n.cfg.level = l; })} />
            <H>Coffee machine</H>
            <Seg accent label="Machine" v={u.cfg.equip} onPick={(x) => change((n) => { if (n.kind === 'coffee') n.cfg.equip = x; })} items={[1, 2, 3, 4].map((n) => ({ id: n, name: EQUIP_NAMES[n].replace(' machine', '') }))} />
            <p class="row between t13 dim"><span>Faster service, better coffee</span><b class="num">{money(equipCost(u.cfg.equip))}</b></p>
            <H>Menu</H>
            <MenuPick
              menu={u.cfg.menu} c={c} site={site} price={u.cfg.price}
              onToggle={(x) => {
                const on = u.cfg.menu.includes(x);
                if (!on && u.cfg.menu.length >= menuSlots(s.size)) return no('The counter is full. Take something off first.');
                if (on && u.cfg.menu.length <= 2) return no('Keep at least two things on the menu');
                sfx('tab');
                buzz('tap');
                change((n) => { if (n.kind === 'coffee') n.cfg.menu = on ? n.cfg.menu.filter((m) => m !== x) : [...n.cfg.menu, x]; });
              }}
            />
            <div class="panel">
              <Dial name="Prices" value={`Latte ${cents(PRODUCT.latte.price * u.cfg.price)}`} label="Prices" text={`${Math.round(u.cfg.price * 100)} percent of the usual price`} v={u.cfg.price} min={0.7} max={1.6} step={0.02} marks={[1]} onInput={(v) => change((n) => { if (n.kind === 'coffee') n.cfg.price = v; })} note="The line marks the usual price in the city." />
            </div>
            <H>Beans</H>
            <Seg label="Beans" v={u.cfg.beans} onPick={(x) => change((n) => { if (n.kind === 'coffee') n.cfg.beans = x; })} items={BEANS.map((b, i) => ({ id: i as 0 | 1 | 2, name: b.name }))} />
            <p class="t13 dim">{BEANS[u.cfg.beans].note}</p>
          </>
        )}
        {u.kind === 'hotel' && (
          <>
            <H>Class</H>
            <StarPick v={u.cfg.star} price={(x) => `${money(STARS[x].build)} a room`} onPick={(x) => change((n) => { if (n.kind === 'hotel') { n.cfg.star = x; n.cfg.amen = n.cfg.amen.filter((a) => a !== 'x'); n.cfg.rate = usualRate(n); } }, true)} />
            <div class="panel stack">
              <Dial name="Rooms" value={u.cfg.rooms} label="Rooms" v={u.cfg.rooms} min={12} max={s.size} step={2} onInput={(v) => change((n) => { if (n.kind === 'hotel') { n.cfg.rooms = v; n.cfg.amen = n.cfg.amen.slice(0, amenSlots(v)); } }, true)} note={u.cfg.rooms < s.size ? 'You can add the other floors later.' : 'The whole lot is used.'} />
              <Dial name="Rate per night" value={money(u.cfg.rate, true)} label="Rate per night" v={u.cfg.rate} min={60} max={Math.round(usualRate(u) * 2)} step={5} marks={[usualRate(u)]} onInput={(v) => change((n) => { if (n.kind === 'hotel') n.cfg.rate = v; })} note={`Usual for ${u.cfg.star} stars here: ${money(usualRate(u), true)}`} />
            </div>
            <H>In the building</H>
            <AmenPick
              amen={u.cfg.amen} star={u.cfg.star} rooms={u.cfg.rooms} c={c}
              onToggle={(x) => {
                const on = u.cfg.amen.includes(x);
                if (!on && u.cfg.amen.length >= amenSlots(u.cfg.rooms)) return no('No space left. More rooms make a larger building.');
                sfx('tab');
                buzz('tap');
                change((n) => { if (n.kind === 'hotel') n.cfg.amen = on ? n.cfg.amen.filter((m) => m !== x) : [...n.cfg.amen, x]; });
              }}
            />
          </>
        )}
        {u.kind === 'taxi' && (
          <>
            <H side={`${carsOf(u)} of ${s.size} bays`}>Fleet</H>
            <div class="stack">
              {carsFor(c).map((m) => {
                const n = u.cfg.fleet[m.id] ?? 0;
                const room0 = s.size - carsOf(u) + n;
                return (
                  <div class="panel tight" key={m.id}>
                    <div class="row top">
                      <span class="carart" style={{ backgroundImage: `url(./art/car-${m.id}.webp)` }} />
                      <div class="grow">
                        <div class="row between"><b>{m.name}</b><b class="t20 num">{n}</b></div>
                        <p class="t13 dim">{m.note} {money(m.price)} each.</p>
                      </div>
                    </div>
                    <Dial name="" value="" label={`${m.name}, number of cars`} v={n} min={0} max={Math.max(1, room0)} step={1} onInput={(v) => { if (carsOf(u) - n + v < 1) return; change((x) => { if (x.kind === 'taxi') { x.cfg.fleet = { ...x.cfg.fleet, [m.id]: v }; if (!v) delete x.cfg.fleet[m.id]; } }, true); }} />
                  </div>
                );
              })}
            </div>
            <p class="t13 dim">Every car needs a city licence for {money(g.eco.permit)}. Licences can be sold again.</p>
            <div class="panel">
              <Dial name="Fare" value={`${Math.round(u.cfg.fare * 100)} % of the usual`} label="Fare" v={u.cfg.fare} min={0.7} max={1.7} step={0.02} marks={[1]} onInput={(v) => change((n) => { if (n.kind === 'taxi') n.cfg.fare = v; })} note={`About ${money(18 * u.cfg.fare)} for a ride through Midtown. Rides in better cars cost more.`} />
            </div>
          </>
        )}
        {u.kind === 'airline' && (
          <>
            <H>First aircraft</H>
            <Seg accent label="Aircraft" v={`${u.cfg.planes[0].t}${u.cfg.planes.length}`} onPick={(id) => change((n) => { if (n.kind === 'airline') startFleet(g, c, n, id.slice(0, -1), Number(id.slice(-1))); })} items={[{ id: 'prop1', name: 'One turboprop' }, { id: 'prop2', name: 'Two turboprops' }, { id: 'jet1', name: 'One jet' }]} />
            <p class="t13 dim">{PLANE[u.cfg.planes[0].t].seats} seats, leased for {money(PLANE[u.cfg.planes[0].t].lease)} a week{u.cfg.planes.length > 1 ? ' each' : ''}. {u.cfg.planes[0].t === 'prop' ? 'Short hops, up to Chicago.' : 'Reaches California, and has to be full to pay for itself.'}</p>
            <H>First cities</H>
            <div class="list">
              {Object.entries(u.cfg.routes).map(([k, r]) => (
                <div class="li" key={k}>
                  <Icon n="airplane-takeoff" s={22} class="gold" />
                  <span class="grow"><b>{CITY[k].name}</b><span class="t13 dim" style={{ display: 'block' }}>{KM[k].toLocaleString('en-US')} km</span></span>
                  <span class="num t14 w6">{r.n} flights a week</span>
                </div>
              ))}
            </div>
            <p class="t13 dim">You can change cities, flights and fares any time.</p>
            <div class="list">
              <div class="li">
                <span class="grow"><b>Advertise from the first day</b><span class="t13 dim" style={{ display: 'block' }}>{FIRST_ADS.map((k) => PROMOS.airline.find((x) => x.id === k)?.name.toLowerCase()).join(' and ').replace(/^./, (x) => x.toUpperCase())}. Nobody knows a new airline.</span></span>
                <Switch label="Advertise from the first day" on={!!u.promo[FIRST_ADS[0]]} onFlip={(on) => change((n) => { n.promo = on ? Object.fromEntries(FIRST_ADS.map((k) => [k, 1 as const])) : {}; })} />
              </div>
            </div>
            <H>On board</H>
            <Seg label="Cabin" v={u.cfg.cabin} onPick={(x) => change((n) => { if (n.kind === 'airline') n.cfg.cabin = x; })} items={CABINS.map((b, i) => ({ id: i as 0 | 1 | 2, name: b.name }))} />
            <p class="t13 dim">{CABINS[u.cfg.cabin].note}</p>
          </>
        )}
        <H>What it costs</H>
        <div class="panel"><BillList q={q} /></div>
        <p class="t13 dim">
          {money(c.books.cash)} in the account of {c.name}. {q.weeks} weeks {kind === 'airline' ? 'until the first flight' : 'of work before the doors open'}.
          {weeks > 0 && weeks < 600 && ` Earned back after about ${weeks < 80 ? `${Math.round(weeks / 5) * 5} weeks` : `${(weeks / 52).toFixed(1)} years`}, once people know ${kind === 'airline' ? 'the name' : 'the place'}.`}
        </p>
      </div>
    </Room>
  );
}
const FIRST_ADS = ['search', 'corp'];
/** Other aircraft, and the timetable that suits them. Works on a copy, so that looking around does not change the dice of the game. */
const startFleet = (g: ReturnType<typeof now>, c: Company, n: Extract<Unit, { kind: 'airline' }>, t: string, k: number) => {
  n.cfg.planes = Array.from({ length: k }, (_, i) => ({ id: `a_new${i}`, t, own: false, cond: 1 }));
  n.cfg.routes = {};
  const copy = { ...g };
  fly(copy, n, network(copy, c, n, n.cfg.planes).routes);
};

/** The pen moves, the stamp comes down. */
export function Signing({ name, what, line, sum, onDone }: { name: string; what: string; line: string; sum: number; onDone: () => void }) {
  const d = useMemo(() => pen(name), [name]);
  useMemo(() => {
    const quick = calm();
    sfx('sign');
    setTimeout(() => {
      sfx('key');
      buzz('big');
    }, quick ? 100 : 1150);
    setTimeout(onDone, quick ? 500 : 1750);
  }, []);
  return (
    <div class="signing" role="status" aria-label="Signing">
      <div class="deed">
        <h2>{what}</h2>
        <p>{line}</p>
        <p class="rule"><span>Paid today</span><b>{money(sum, true)}</b></p>
        <svg viewBox="-6 0 252 84" aria-hidden="true">
          <path d="M0 70H240" stroke="currentColor" stroke-width="1" opacity=".35" />
          <path class="ink" d={d} pathLength={1} fill="none" stroke="var(--pen)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span class="stamp">Signed</span>
      </div>
    </div>
  );
}
const UP = 'bdfhklt';
const DOWN = 'gjpqyz';
/** Turns a name into something that looks like handwriting. */
export function pen(name: string): string {
  const s = name.trim().toLowerCase().replace(/[^a-z ]/g, 'n').slice(0, 14) || 'boss';
  const w = Math.min(24, 200 / s.length);
  let x = 6;
  let p = `M${x} 62`;
  let h = 7;
  [...s].forEach((ch, i) => {
    h = (h * 31 + ch.charCodeAt(0)) % 97;
    const j = (h % 9) - 4;
    if (ch === ' ') {
      x += w * 0.7;
      p += ` M${x} 58`;
      return;
    }
    const first = i === 0 || s[i - 1] === ' ';
    const up = first ? 48 : UP.includes(ch) ? 38 : 15 + j;
    const dn = DOWN.includes(ch) ? 18 : 0;
    const k = first ? 1.5 : 1;
    p += ` C${x + w * 0.7 * k} ${60 - up} ${x + w * 1.05 * k} ${50 - up} ${x + w * 0.42 * k} ${54 - up * 0.3}`;
    p += ` S${x + w * 0.3 * k} ${66 + dn} ${x + w * k} ${60 + j * 0.4}`;
    x += w * k;
  });
  return `${p} q14 -10 24 -2 C${x + 10} 74 ${x * 0.5} 76 ${Math.max(10, x * 0.22)} 73`;
}
