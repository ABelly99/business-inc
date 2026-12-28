/** One of your locations: the room you will see most often. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { askBank } from '../../app/go';
import { unitOf } from '../../app/play';
import { back, room, run, setTab, sheet, toast, useGame } from '../../app/state';
import { AREAS, SITE } from '../../city/grid';
import type { Glyph } from '../../data/glyphs';
import {
  act, ACTS, addRooms, buyAmenity, buyCars, buyMachine, carCost, carSale, dropAmenity, exitValue, fireManager, fixUp, machineCost, remodel, remodelCost, renovateCost, restar, restarCost, roomCost,
  sellCars, sellLocation, setAuto, setFocus, setPromo, setSurge, setUnitStance, toggleMenu, tune, type Dial as Knob,
} from '../../sim/actions';
import { hints, type Hint } from '../../sim/advice';
import { isNew, learn, lesson, type Say } from '../../sim/coach';
import { avg, EQUIP_NAMES } from '../../sim/core';
import { AMENITY, BEANS, CAR, FOCUS, HOURS, PRODUCT, PROMOS, SEGS, STARS, WORDS } from '../../sim/data/offers';
import { amenSlots, around, carsOf, crewNeed, hotelNeed, links, PAY, score, shiftsTaken, staffAims } from '../../sim/eval';
import { usualRate } from '../../sim/auto';
import { gain, outlook, worth } from '../../sim/forecast';
import { FIELD_NAMES } from '../../sim/people';
import { reviews } from '../../sim/reviews';
import { cents, dateOf, money, pct } from '../../sim/say';
import type { Company, Game, Industry, Lvl, Unit, UnitEval, UnitOf } from '../../sim/types';
import { sfx } from '../../audio/sound';
import { ask } from '../kit/ask';
import { Bar, Btn, cx, Delta, Empty, H, Icon, KV, Levels, Logo, Num, Ring, Seg, Stars, Switch } from '../kit/base';
import { Bars, Parts, Spark } from '../kit/charts';
import { Face } from '../kit/face';
import { AmenPick, carsFor, LevelPick, MenuPick, StarPick, StylePick } from '../kit/pickers';
import { areaName, aUnit, Facts, KIND_ICON, Outcome, placeName, Ratings, Short, stageOf, TONE, Worth } from '../kit/parts';
import { Dial } from '../kit/slider';
import { Room, type TabDef, useHere } from '../kit/shell';
import { Scene } from '../scene/scene';
import { AirOffer } from './air';
import { Meet, Teach, useLesson, usePoint } from './coach';
import { PersonCard } from './people';

const OFFER: Record<string, [string, Glyph]> = { coffee: ['Menu', 'coffee'], hotel: ['Rooms', 'key'], taxi: ['Fleet', 'car-profile'], airline: ['Flights', 'globe-hemisphere-west'] };
interface P<U extends Unit = Unit> {
  g: Game;
  c: Company;
  u: U;
}

export function PlaceRoom({ id = '' }: { id?: string }) {
  const g = useGame();
  const x = unitOf(g, id);
  if (!x) return <Room tone="r-city" title="Closed"><Empty icon="door-open" title="This place is not yours any more" /></Room>;
  return <Place key={id} g={g} c={x.c} u={x.u} />;
}
function Place({ g, c, u }: P) {
  const h = useHere();
  const ar = useAr({ g, c, u });
  const hs = hints(g, c, u);
  const bad = (t: Hint['tab']) => (u.auto && u.mgr ? 0 : hs.filter((y) => y.tone === 'bad' && y.tab === t).length);
  const tabs: TabDef[] = [
    { id: 'home', name: 'Overview', icon: KIND_ICON[u.kind] === 'coffee' ? 'storefront' : KIND_ICON[u.kind] },
    { id: 'offer', name: OFFER[u.kind][0], icon: OFFER[u.kind][1], dot: bad('offer') },
    { id: 'team', name: 'Team', icon: 'users-three', dot: bad('team') },
    { id: 'promo', name: 'Promotion', icon: 'megaphone', dot: bad('promo') },
    { id: 'money', name: 'Money', icon: 'coins', dot: bad('money') },
  ];
  const tab = tabs.some((t) => t.id === h.tab) ? h.tab : 'home';
  // what the settings lead to. The bar at the bottom shows it, and so do the notes next to the sliders
  const o = u.build <= 0 && (tab === 'offer' || tab === 'team' || tab === 'promo') ? outlook(g, c, u, ar) : undefined;
  return (
    <Room
      tone={TONE[u.kind]} title={u.kind === 'airline' ? c.name : SITE[u.site].name} sub={u.kind === 'airline' ? 'Base at JFK' : `${areaName(u.site)}, ${c.name}`}
      left={<button type="button" aria-label={`${c.name}, head office`} onClick={() => room('hq', c.id)}><Logo c={c} s={42} /></button>}
      tabs={tabs} foot={o && <Outcome o={o} now={u.last?.profit ?? 0} />}
    >
      {tab === 'home' && <Home g={g} c={c} u={u} hs={hs} />}
      {tab === 'offer' && <Offer g={g} c={c} u={u} e={o?.e} />}
      {tab === 'team' && <Team g={g} c={c} u={u} e={o?.e} />}
      {tab === 'promo' && <Promo g={g} c={c} u={u} />}
      {tab === 'money' && <Money g={g} c={c} u={u} />}
    </Room>
  );
}
const useAr = ({ g, c, u }: P) => useMemo(() => around(g, c, u), [g.week, u.id, u.mgr?.id, u.act.length]);

// ---------- overview ----------
function Home({ g, c, u, hs }: P & { hs: Hint[] }) {
  const h = useHere();
  const e = u.last;
  const w = WORDS[u.kind];
  const n = u.hist.length;
  const [more, setMore] = useState(false);
  const ar = useAr({ g, c, u });
  const say = useLesson('place');
  useEffect(() => {
    if (u.build <= 0 && lesson(g)?.id === 'in') run((gg) => learn(gg, 'in'), null);
  }, [u.build]);
  if (u.build > 0 || !e) return <Building g={g} c={c} u={u} say={say} />;
  const guests = reviews(u, g.week);
  const was = u.hist[n - 2];
  const rep = g.report?.w === g.week ? g.report : null;
  const why = rep?.units.find((x) => x.unit === u.id)?.why ?? (u.kind === 'coffee' || u.kind === 'taxi' ? rep?.sky?.split(':')[0] : '');
  return (
    <>
      <Scene unit={u} c={c} serve={u.kind === 'coffee' ? cents(e.avg) : undefined} />
      {say ? <Teach say={say} onClick={() => (say.point === 'offer' ? setTab(h.key, 'offer') : document.querySelector('.room .shelf .act')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))} />
        : isNew(g, u.kind) ? <Meet k={u.kind} />
        : (
          <button type="button" class="advice" onClick={() => (hs[0].tab === 'home' ? setMore(!more) : setTab(h.key, hs[0].tab))}>
            <span class="grow">
              <b class="t15">{hs[0].t}</b>
              {hs.length > 1 && !more && <span class="t12 dim" style={{ display: 'block' }}>{hs.length - 1} more {hs.length === 2 ? 'thing' : 'things'} to look at</span>}
            </span>
            <span class="bustbox"><Face f={u.mgr?.face ?? 4} s={64} bust /></span>
          </button>
        )}
      <div class="pad">
        {hs.length > 1 && (
          <div class="list">
            {hs.slice(1, more ? 6 : 2).map((x) => (
              <button type="button" class="li t14" key={x.t} onClick={() => setTab(h.key, x.tab)}>
                <Icon n={x.tone === 'bad' ? 'warning' : 'lightbulb'} s={19} class={x.tone === 'bad' ? 'warn' : 'dim3'} />
                <span class="grow">{x.t}</span>
                <Icon n="caret-right" s={14} class="go" />
              </button>
            ))}
          </div>
        )}
        <div class="lead">
          <div class="grow">
            <span class="t13 dim w6">Profit last week</span>
            <div class={cx('t30 w8 num', e.profit < 0 && 'bad')}><Num v={e.profit} f="full" /></div>
            <span class="t13">{was ? <Delta v={e.profit - was.p} /> : <span class="dim3">First week</span>}</span>
            {was && why && <span class="t13 dim" style={{ display: 'block' }}>{why}</span>}
          </div>
          <Spark d={u.hist.slice(-26).map((x) => x.p)} w={128} h={54} />
        </div>
        <Facts items={[
          [w.vol.replace(/^./, (x) => x.toUpperCase()), <Num key="vol" v={e.vol} f="int" />],
          [w.avg, e.avg < 100 ? cents(e.avg) : money(e.avg)],
          [w.cap, pct(Math.min(1, e.util))],
        ]} />
        <Hours g={g} c={c} u={u} />
        <H side={<Stars v={score(u)} s={16} />}>What people think</H>
        <div class="panel"><Ratings kind={u.kind} v={u.r4} aim={e.aim} /></div>
        <div class="stack">
          {guests.map((r) => (
            <div class="review" key={r.text}>
              <Face f={r.face} s={34} />
              <div class="grow">
                <div class="row between"><span class="t13"><b>{r.name}</b> <span class="dim3">{r.who}</span></span><Stars v={r.stars} s={12} /></div>
                <p class="t14">{r.text}</p>
              </div>
            </div>
          ))}
        </div>
        <Boss g={g} c={c} u={u} />
        {ar.link > 0.005 && (
          <>
            <H>Your companies help each other</H>
            <div class="list" style={{ padding: '4px 14px' }}>{links(g, u).map((l) => <KV key={l.label} k={l.label} v={`+${pct(l.v)}`} tone="good" />)}</div>
          </>
        )}
        {u.fx.length > 0 && (
          <div class="row" style={{ flexWrap: 'wrap' }}>{u.fx.map((f) => <span class={cx('chip', f.v > 0 ? 'good' : 'bad')} key={f.label}>{f.label}, until {dateOf(f.until).short}</span>)}</div>
        )}
        <Notes u={u} />
      </div>
    </>
  );
}
function Building({ g, c, u, say }: P & { say?: Say }) {
  const p = 1 - u.build / Math.max(1, u.buildTotal);
  return (
    <>
      <Scene unit={u} c={c} />
      {say && <Teach say={say} />}
      <div class="pad">
        <div class="lead">
          <div class="grow">
            <span class="t13 dim w6">{u.kind === 'airline' ? 'Papers and training' : 'Under construction'}</span>
            <div class="t30 w8">{u.build > 0 ? `${u.build} ${u.build === 1 ? 'week' : 'weeks'} to go` : 'Ready'}</div>
          </div>
          <Icon n={u.kind === 'airline' ? 'certificate' : 'hammer'} s={44} class="gold" />
        </div>
        <div class="stack g2">
          <Bar v={Math.max(0.05, p)} />
          <span class="t14 dim">{stageOf(u)}</span>
        </div>
        <p class="dim">Use the time: choose what you offer, look for a manager, or think about how people will hear of the place.</p>
        <Boss g={g} c={c} u={u} />
        <Notes u={u} />
      </div>
    </>
  );
}
function Hours({ g, u }: P) {
  if (u.build > 0) return null;
  const max = 3 + (g.you.perks.includes('time') ? 1 : 0);
  return (
    <>
      <H side={<span class="row" style={{ gap: '4px' }}>{Array.from({ length: max }, (_, i) => <Icon key={i} n="clock" s={17} class={i < g.you.time ? 'gold' : 'dim3'} />)}</span>}>Your own hours</H>
      <div class="shelf" role="group" aria-label="Things you can do yourself">
        {ACTS.map((a) => {
          const done = u.act.includes(a.id);
          return (
            <button type="button" key={a.id} class={cx('card act', done && 'done')} disabled={done || g.you.time < 1} onClick={() => run((gg) => { const e = act(gg, u, a.id); if (!e) learn(gg, 'act'); return e; }, 'good')}>
              <Icon n={done ? 'check-circle' : a.icon} s={30} class={done ? 'good' : 'gold'} />
              <b>{a.name[u.kind]}</b>
              <span class="t12 dim">{done ? 'Done this week' : a.note}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
const STANCE = [{ id: 'growth', name: 'Growth' }, { id: 'balanced', name: 'Balance' }, { id: 'profit', name: 'Profit' }] as const;
/** Who decides here: you or a manager. */
function Boss({ c, u }: P) {
  const h = useHere();
  if (c.ceo) return <p class="panel tight row t14"><Face f={c.ceo.face} s={34} /><span><b>{c.ceo.name}</b> runs the company and decides here.</span></p>;
  if (!u.mgr) {
    return (
      <div class="panel row" style={{ gap: '12px' }}>
        <Icon n="user-plus" s={30} class="gold" />
        <span class="grow"><b>You run this place yourself</b><span class="t13 dim" style={{ display: 'block' }}>A manager sets prices, staff and offer for you.</span></span>
        <Btn size="small" onClick={() => sheet('hire', u.id)}>Hire</Btn>
      </div>
    );
  }
  const m = u.mgr;
  return (
    <div class="panel stack g3">
      <div class="row" style={{ gap: '12px' }}>
        <button type="button" class="row grow" style={{ gap: '12px' }} onClick={() => setTab(h.key, 'team')}>
          <Face f={m.face} s={46} />
          <span class="grow"><b>{m.name}</b><span class="t13 dim" style={{ display: 'block' }}>{u.auto ? 'Decides alone' : 'Only gives advice'}</span></span>
        </button>
        <Switch on={u.auto} label={`${m.name} decides alone`} onFlip={(v) => run(() => setAuto(u, v), null)} />
      </div>
      {u.auto && <Seg label="Direction" v={u.stance} items={STANCE} onPick={(s) => run(() => setUnitStance(u, s), null)} />}
    </div>
  );
}
const Notes = ({ u }: { u: Unit }) =>
  u.notes.length ? (
    <>
      <H>Diary</H>
      <ol class="diary">
        {u.notes.slice(0, 8).map((x, i) => (
          <li key={i}><span class="dim3 t12">{dateOf(x.w).month.slice(0, 3)}, week {dateOf(x.w).nth}</span><span class="t14">{x.t}{x.by && <span class="dim">, {x.by}</span>}</span></li>
        ))}
      </ol>
    </>
  ) : null;

/** Tells the owner when a manager may turn the same knobs. */
function Auto({ c, u }: P) {
  const by = c.ceo ?? (u.auto ? u.mgr : null);
  if (!by) return null;
  return (
    <div class="panel tight row t14">
      <Face f={by.face} s={34} />
      <span class="grow dim"><b style={{ color: 'var(--text)' }}>{by.name}</b> looks after this and may change it again.</span>
      {!c.ceo && <Switch on label={`${by.name} decides alone`} onFlip={() => run(() => setAuto(u, false), null)} />}
    </div>
  );
}
const turn = (u: Unit, k: Knob) => (v: number) => run(() => tune(u, k, v), null);
/** The first time somebody sets a price: say why, then say well done, without moving anything under the finger. */
function PriceLesson() {
  const g = useGame();
  const [on] = useState(() => lesson(g)?.id === 'price');
  const done = lesson(g)?.id !== 'price';
  usePoint(on && !done ? 'dial' : undefined);
  if (!on) return null;
  return <Teach say={{ t: done ? 'You see? Every price has two sides. Find the spot where both of you are happy.' : 'Drag the price up and down. The forecast below shows what it does to your week.' }} />;
}

// ---------- offer ----------
/** e = the week that the settings lead to */
type Lead<U extends Unit = Unit> = P<U> & { e?: UnitEval };
function Offer(p: Lead) {
  const { u } = p;
  return (
    <>
    <PriceLesson />
    <div class="pad">
      <Auto {...p} />
      {u.kind === 'coffee' && <CoffeeOffer {...p} u={u} />}
      {u.kind === 'hotel' && <HotelOffer {...p} u={u} />}
      {u.kind === 'taxi' && <TaxiOffer {...p} u={u} />}
      {u.kind === 'airline' && <AirOffer {...p} u={u} />}
    </div>
    </>
  );
}
type Plan = (c: Company, u: Unit) => string | null;
/** What an investment brings and the button that pays for it. The very same action is first tried on a copy and then done. */
function Invest({ g, c, u, cost, icon, label, plan, onDone }: P & { cost: number; icon: Glyph; label: string; plan: Plan; onDone?: () => void }) {
  const ar = useAr({ g, c, u });
  const short = cost - c.books.cash;
  return (
    <div class="panel tight stack g3">
      <Worth x={gain(g, c, u, plan, ar)} cost={cost} />
      {short > 0 ? <Short g={g} c={c} sum={short} /> : <Btn wide icon={icon} onClick={() => run(() => plan(c, u), 'build') && onDone?.()}>{label}</Btn>}
    </div>
  );
}
function CoffeeOffer({ g, c, u, e }: Lead<UnitOf<'coffee'>>) {
  const [equip, setEquip] = useState(u.cfg.equip);
  const [level, setLevel] = useState(u.cfg.level);
  const [style, setStyle] = useState(u.cfg.style);
  const site = u.site;
  const mc = machineCost(u, equip);
  const rc = remodelCost(u, level, style);
  return (
    <>
      <div class="panel">
        <Dial name="Prices" value={`Latte ${cents(PRODUCT.latte.price * u.cfg.price)}`} label="Prices" text={`${Math.round(u.cfg.price * 100)} percent of the usual price`} v={u.cfg.price} min={0.6} max={1.7} step={0.02} marks={[1]} onInput={turn(u, 'price')} onDone={() => run((gg) => learn(gg, 'price'), null)} />
        <div class="row between t13 dim"><span>{e ? `Average bill ${cents(e.avg)}` : 'The line is the usual city price'}</span><span>{u.cfg.price > 1 ? '+' : ''}{pct(u.cfg.price - 1)}</span></div>
      </div>
      <H>Menu</H>
      <MenuPick menu={u.cfg.menu} c={c} site={site} price={u.cfg.price} week={g.week} onToggle={(x) => run(() => toggleMenu(u, x), 'tab')} />
      <H>Beans</H>
      <Seg label="Beans" v={u.cfg.beans} onPick={turn(u, 'beans')} items={BEANS.map((b, i) => ({ id: i, name: b.name }))} />
      <p class="t13 dim">{BEANS[u.cfg.beans].note}</p>
      <H>Opening hours</H>
      <Seg label="Opening hours" v={u.cfg.hours} onPick={turn(u, 'hours')} items={HOURS.map((b, i) => ({ id: i, name: b.name }))} />
      <p class="t13 dim">{HOURS[u.cfg.hours].note} Takes a team of at least {HOURS[u.cfg.hours].min}.</p>
      <H side={EQUIP_NAMES[u.cfg.equip]}>Machine</H>
      <Seg accent label="Machine" v={equip} onPick={setEquip} items={[1, 2, 3, 4].filter((n) => n >= u.cfg.equip).map((n) => ({ id: n, name: EQUIP_NAMES[n].replace(' machine', '') }))} />
      {equip !== u.cfg.equip && <Invest g={g} c={c} u={u} cost={mc} icon="wrench" label={`Install for ${money(mc)}`} plan={(cc, x) => buyMachine(cc, x, equip)} />}
      <H side={`${SITE[site].size.toLocaleString('en-US')} square feet`}>Interior</H>
      <StylePick v={style} site={site} onPick={setStyle} />
      <LevelPick v={level} price={(l) => remodelCost(u, l, style)} onPick={setLevel} />
      {(level !== u.cfg.level || style !== u.cfg.style) && (
        <Invest g={g} c={c} u={u} cost={rc} icon="paint-roller" label={`Rebuild for ${money(rc)}`} plan={(cc, x) => remodel(cc, x, level, style)} onDone={() => toast('The paint is still wet, but it looks great', 'good')} />
      )}
    </>
  );
}
function HotelOffer({ g, c, u, e }: Lead<UnitOf<'hotel'>>) {
  const [star, setStar] = useState(u.cfg.star);
  const [rooms, setRooms] = useState(u.cfg.rooms);
  const usual = usualRate(u);
  const max = SITE[u.site].size;
  const ar = useAr({ g, c, u });
  const build = (x: string) => {
    const a = AMENITY[x];
    const short = a.cost - c.books.cash;
    const x1 = u.cfg.amen.length < amenSlots(u.cfg.rooms) ? ` ${worth(gain(g, c, u, (cc, y) => buyAmenity(cc, y, x), ar), a.cost)}` : '';
    ask({
      tone: 'r-hotel', title: a.name, sub: a.note, body: `Building it costs ${money(a.cost)}, running it ${money(a.run)} a week.${x1}`,
      yes: short > 0 ? 'Ask the bank' : `Build for ${money(a.cost)}`, icon: short > 0 ? 'bank' : 'hammer', go: () => (short > 0 ? askBank(g, c, short) : run(() => buyAmenity(c, u, x), 'build')),
    });
  };
  return (
    <>
      <div class="panel">
        <Dial name="Rate per night" value={money(u.cfg.rate, true)} label="Rate per night" text={money(u.cfg.rate, true)} v={u.cfg.rate} min={Math.round(usual * 0.4)} max={Math.round(usual * 2)} step={5} marks={[usual]} onInput={turn(u, 'rate')} note={`Usual for ${u.cfg.star} stars in ${areaName(u.site)}: ${money(usual, true)}.${e ? ` Fills about ${pct(Math.round(e.util * 20) / 20)} of the rooms.` : ''}`} />
      </div>
      <H>In the building</H>
      <AmenPick
        amen={u.cfg.amen} owned={u.cfg.amen} star={u.cfg.star} rooms={u.cfg.rooms} c={c}
        onToggle={(x) => {
          const a = AMENITY[x];
          if (u.cfg.amen.includes(x)) ask({ tone: 'r-hotel', title: `Close: ${a.name}?`, body: `Saves ${money(a.run)} a week. The furniture is worth nothing afterwards.`, yes: 'Close it', bad: true, go: () => run(() => dropAmenity(u, x), 'close') });
          else build(x);
        }}
      />
      {u.cfg.rooms < max && (
        <>
          <H side={`${u.cfg.rooms} of ${max}`}>More rooms</H>
          <div class="panel stack">
            <Dial name="Rooms" value={rooms} label="Rooms" v={rooms} min={u.cfg.rooms} max={max} step={2} onInput={setRooms} />
          </div>
          {rooms > u.cfg.rooms && <Invest g={g} c={c} u={u} cost={roomCost(u, rooms - u.cfg.rooms)} icon="hard-hat" label={`Add ${rooms - u.cfg.rooms} for ${money(roomCost(u, rooms - u.cfg.rooms))}`} plan={(cc, x) => addRooms(cc, x, rooms - u.cfg.rooms)} />}
        </>
      )}
      <H side={`now ${STARS[u.cfg.star].name}`}>Class</H>
      <StarPick v={star} min={u.cfg.star} onPick={setStar} />
      {star !== u.cfg.star && <Invest g={g} c={c} u={u} cost={restarCost(u, star)} icon="star" label={`Rebuild to ${star} stars for ${money(restarCost(u, star))}`} plan={(cc, x) => restar(cc, x, star)} />}
    </>
  );
}
function TaxiOffer({ g, c, u, e }: Lead<UnitOf<'taxi'>>) {
  const max = SITE[u.site].size;
  const free = max - carsOf(u);
  return (
    <>
      <div class="panel stack">
        <Dial name="Fare" value={`${Math.round(u.cfg.fare * 100)} %`} label="Fare" text={`${Math.round(u.cfg.fare * 100)} percent of the usual fare`} v={u.cfg.fare} min={0.6} max={1.8} step={0.02} marks={[1]} onInput={turn(u, 'fare')} note={e ? `Average ride ${cents(e.avg)}` : undefined} />
        <Dial name="Drivers keep" value={pct(u.cfg.split)} label="Share of the fare for drivers" v={u.cfg.split} min={0.3} max={0.6} step={0.01} marks={[0.42]} onInput={turn(u, 'split')} note={e?.mem ? `${money(e.mem)} per shift. ${shiftsTaken(e.mem) > 0.985 ? 'Every shift finds a driver.' : `${pct(shiftsTaken(e.mem))} of the shifts find a driver.`}` : 'A fair share fills every shift'} />
        <div class="row between"><span><b class="t14">Higher fares in the rain</b><span class="t13 dim" style={{ display: 'block' }}>More money, more grumbling</span></span><Switch on={u.cfg.surge} label="Higher fares in bad weather" onFlip={(v) => run(() => setSurge(u, v), null)} /></div>
      </div>
      <H>Where cars wait</H>
      <Seg label="Where cars wait" v={u.cfg.focus} onPick={(x) => run(() => setFocus(u, x), null)} items={FOCUS.map((f) => ({ id: f.id as string, name: f.name }))} />
      <p class="t13 dim">{FOCUS.find((f) => f.id === u.cfg.focus)?.note}</p>
      <H side={`${carsOf(u)} of ${max} bays`}>Fleet</H>
      <div class="stack">
        {carsFor(c).map((m) => {
          const n = u.cfg.fleet[m.id] ?? 0;
          return (
            <div class="panel tight stack" key={m.id}>
              <div class="row top">
                <span class="carart" style={{ backgroundImage: `url(./art/car-${m.id}.webp)` }} />
                <div class="grow">
                  <div class="row between"><b>{m.name}</b><b class="t20 num">{n}</b></div>
                  <p class="t13 dim">{m.note}</p>
                </div>
              </div>
              <div class="two">
                <Btn size="small" kind="dark" disabled={n < 1 || carsOf(u) < 2} onClick={() => sheet('cars', u.id, `-${m.id}`)}>Sell</Btn>
                <Btn size="small" disabled={free < 1} icon="plus" onClick={() => sheet('cars', u.id, m.id)}>{free < 1 ? 'Garage is full' : 'Buy'}</Btn>
              </div>
            </div>
          );
        })}
      </div>
      <p class="t13 dim">A city licence costs {money(g.eco.permit)} this week. Its price moves like a share.</p>
    </>
  );
}
/** Buying or selling several cars at once. arg = model, with a minus for selling. */
export function CarsSheet({ id = '', arg = '' }: { id?: string; arg?: string }) {
  const g = useGame();
  const x = unitOf(g, id);
  const sell = arg[0] === '-';
  const m = CAR[sell ? arg.slice(1) : arg];
  const [n, setN] = useState(1);
  if (x?.u.kind !== 'taxi') return null;
  const { c, u } = x;
  const free = SITE[u.site].size - carsOf(u);
  const max = sell ? Math.min(u.cfg.fleet[m.id] ?? 0, carsOf(u) - 1) : Math.max(1, Math.min(free, Math.floor(c.books.cash / carCost(g, c, u, m.id, 1))));
  const k = Math.max(1, Math.min(n, max));
  const sum = sell ? carSale(g, u, m.id, k) : carCost(g, c, u, m.id, k);
  const less = sell ? Math.round(gain(g, c, u, (cc, y) => sellCars(g, cc, y, m.id, k)) / 10) * 10 : 0;
  return (
    <AskCars
      title={`${sell ? 'Sell' : 'Buy'}: ${m.name}`} sub={m.note} tone="r-taxi"
      foot={<Btn size="big" wide icon={sell ? 'coins' : 'key'} onClick={() => run((gg) => (sell ? sellCars(gg, c, u, m.id, k) : buyCars(gg, c, u, m.id, k)), 'cash') && back()}>{sell ? 'Sell' : 'Buy'} {k} for {money(sum)}</Btn>}
    >
      <div class="center"><span class="carart" style={{ display: 'inline-block', width: '190px', height: '112px', backgroundImage: `url(./art/car-${m.id}.webp)` }} /></div>
      <div class="panel"><Dial name="Cars" value={k} label="Cars" v={k} min={1} max={Math.max(1, max)} step={1} onInput={setN} note={sell ? 'You get the licence price and the used value.' : `${money(m.price)} for the car, ${money(g.eco.permit)} for the licence, each`} /></div>
      {sell
        ? <p class="row t14" style={{ gap: '9px' }}><Icon n={less > 0 ? 'trend-up' : 'trend-down'} s={21} class={less > 0 ? 'good' : 'bad'} /><span>About {money(Math.abs(less))} {less > 0 ? 'more' : 'less'} a week without {k === 1 ? 'it' : 'them'}.</span></p>
        : <Worth x={gain(g, c, u, (cc, y) => buyCars(g, cc, y, m.id, k))} cost={sum} />}
      <p class="t13 dim">{c.name} has {money(c.books.cash)}.</p>
    </AskCars>
  );
}

// ---------- team ----------
const staffNeed = (c: Company, u: Unit): number | null => (u.kind === 'hotel' ? hotelNeed(c, u) : u.kind === 'taxi' ? crewNeed(u) : null);
function Team({ g, c, u, e }: Lead) {
  const base = PAY[u.kind];
  const need = staffNeed(c, u);
  const top = u.kind === 'coffee' ? 16 : Math.max(12, Math.ceil((need ?? u.staff.n) * 1.6), u.staff.n + 6);
  const [sk, mo] = staffAims(g, c, u, e?.util ?? 0.6);
  const w = WORDS[u.kind];
  const util = e?.util ?? 0;
  return (
    <div class="pad">
      <Auto g={g} c={c} u={u} />
      <div class="panel stack">
        <Dial
          name={`${w.staff.replace(/^./, (x) => x.toUpperCase())}`} value={u.staff.n} label={`Number of ${w.staff}`} v={u.staff.n} min={1} max={top} step={1} marks={need ? [need] : []} onInput={turn(u, 'staff')}
          note={need ? `The line is what ${u.kind === 'hotel' ? `${u.cfg.rooms} rooms` : `${carsOf(u as UnitOf<'taxi'>)} cars`} need.` : u.kind === 'coffee' ? (util > 1 ? `The queue is too long for ${Math.round(e?.lost ?? 0).toLocaleString('en-US')} people a week.` : util < 0.6 ? 'There is time to polish the cups twice.' : 'Busy, but nobody has to run.') : 'More flights need more hands on the ground.'}
        />
        <Dial name="Pay a week" value={money(base * u.staff.wage)} label="Pay" text={money(base * u.staff.wage)} v={u.staff.wage} min={0.75} max={1.6} step={0.05} marks={[1]} onInput={turn(u, 'wage')} note={`Usual in the city: ${money(base)}. Better pay brings better people, slowly.`} />
      </div>
      <div class="two">
        <Meter name="Skill" v={u.staff.skill} to={sk} note={u.staff.skill > 0.7 ? 'They could teach' : u.staff.skill > 0.45 ? 'Know their job' : 'Still learning'} />
        <Meter name="Mood" v={u.staff.morale} to={mo} note={u.staff.morale > 0.7 ? 'They whistle at work' : u.staff.morale > 0.45 ? 'All right' : 'They read job adverts'} />
      </div>
      {u.mgr ? (
        <>
          <H>Manager</H>
          <PersonCard p={u.mgr} c={c} u={u} onFire={() => run((gg) => fireManager(gg, c, u), 'close')}>
            {!c.ceo && (
              <>
                <div class="row between"><span class="t14 w6">Decides alone about {Object.values(FIELD_NAMES).length} things: people, product, promotion, prices</span><Switch on={u.auto} label="Decides alone" onFlip={(v) => run(() => setAuto(u, v), null)} /></div>
                {u.auto && <Seg label="Direction" v={u.stance} items={STANCE} onPick={(s) => run(() => setUnitStance(u, s), null)} />}
              </>
            )}
          </PersonCard>
        </>
      ) : (
        <div class="panel stack g3">
          <div class="row" style={{ gap: '10px' }}><Icon n="user-plus" s={30} class="gold" /><b class="t17">Nobody but you</b></div>
          <p class="t14 dim">You can look after two places yourself. A manager keeps this one running when you are not there, and decides about prices, staff and offer.</p>
          <Btn wide icon="handshake" onClick={() => sheet('hire', u.id)}>See the applicants</Btn>
        </div>
      )}
    </div>
  );
}
function Meter({ name, v, to, note }: { name: string; v: number; to: number; note: string }) {
  const d = to - v;
  return (
    <div class="panel tight">
      <div class="row between"><b class="t14">{name}</b><span class="row t14 num" style={{ gap: '3px' }}><b>{Math.round(v * 100)}</b>{Math.abs(d) > 0.03 && <Icon n={d > 0 ? 'caret-up' : 'caret-down'} s={13} class={d > 0 ? 'good' : 'bad'} />}</span></div>
      <div style={{ margin: '7px 0' }}><Bar v={v} mark={to} tone={v < 0.35 ? 'bad' : undefined} /></div>
      <span class="t12 dim">{note}</span>
    </div>
  );
}

// ---------- promotion ----------
function Promo({ g, c, u }: P) {
  const list = PROMOS[u.kind];
  const segs = SEGS[u.kind];
  const size = useMemo(() => {
    const base = Object.values(u.promo).some((l) => l > 0) ? u.last?.cost.promo ?? 0 : 0;
    const raw = list.reduce((t, p) => t + ((u.promo[p.id] ?? 0) ? p.cost[(u.promo[p.id] ?? 1) - 1] : 0), 0);
    return raw && base ? base / raw : u.kind === 'hotel' ? 0.6 + u.cfg.rooms / 70 : u.kind === 'taxi' ? 0.7 + carsOf(u) / 16 : u.kind === 'airline' ? 0.55 + u.cfg.planes.length / 4 : 0.8 + 1.3 * SITE[u.site].traffic;
  }, [g.week, u.id]);
  return (
    <div class="pad">
      <Auto g={g} c={c} u={u} />
      <div class="panel row" style={{ gap: '16px' }}>
        <Ring v={u.aw} s={74} w={8}><b class="t17 num">{Math.round(u.aw * 100)}</b></Ring>
        <div class="grow">
          <b class="t17">{Math.round(u.aw * 100)} in 100 people know {u.kind === 'airline' ? c.name : 'this place'}</b>
          <p class="t13 dim">{(u.last?.awAim ?? 0) > u.aw + 0.02 ? 'More every week.' : (u.last?.awAim ?? 1) < u.aw - 0.02 ? 'They are starting to forget.' : 'It stays about there.'} Promotion, happy guests and a known name help.</p>
        </div>
      </div>
      <div class="list">
        {list.map((p) => {
          const l = u.promo[p.id] ?? 0;
          const best = p.seg.map((v, i) => [v, i] as const).filter(([v]) => v >= 0.07).sort((a, b) => b[0] - a[0]).slice(0, 2);
          return (
            <div class="li promo" key={p.id}>
              <Icon n={p.icon as Glyph} s={26} class={l ? 'gold' : 'dim3'} />
              <span class="grow">
                <b>{p.name}</b>
                <span class="t13 dim" style={{ display: 'block' }}>{p.note}</span>
                <span class="t12 dim3">Reaches {best.length ? best.map(([, i]) => segs[i].name.toLowerCase()).join(' and ') : 'everybody'}</span>
              </span>
              <span class="right" style={{ width: '116px' }}>
                <Levels v={l} label={p.name} onPick={(x) => run(() => setPromo(u, p.id, x as Lvl), null)} />
                <span class={cx('t12 num', l ? 'gold w6' : 'dim')} style={{ display: 'block', marginTop: '5px' }}>{l ? `${money(p.cost[l - 1] * size)} a week` : `from ${money(p.cost[0] * size)}`}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- money ----------
const COSTS: [keyof UnitEval['cost'], string, Partial<Record<Industry, string>>?][] = [
  ['goods', 'Goods', { hotel: 'Linen and breakfast', taxi: 'Fuel and power', airline: 'Fuel and meals' }],
  ['wages', 'Wages', { taxi: 'Drivers and crew' }],
  ['mgr', 'Manager'],
  ['rent', 'Rent', { hotel: 'Property tax', airline: 'Leases and gates' }],
  ['promo', 'Promotion'],
  ['other', 'Power, cards, repairs', { hotel: 'Power, repairs, booking fees', taxi: 'Insurance, app, repairs', airline: 'Maintenance, sales, offices' }],
  ['dep', 'Wear of what you bought'],
];
function Money({ g, c, u }: P) {
  const e = u.last;
  const v = exitValue(g, c, u);
  const fix = renovateCost(u);
  const last = u.hist.slice(-26);
  const y = avg(u.hist.map((x) => x.p), 13);
  const segs = SEGS[u.kind];
  if (!e || !last.length) return <div class="pad"><Empty icon="coins" title="No money yet">Numbers appear after the first open week.</Empty></div>;
  const reach = Math.max(0.05, ...e.why.map((d) => Math.abs(d.v)));
  return (
    <div class="pad">
      <H side="per week">Profit</H>
      <div class="panel"><Bars d={last.map((x) => x.p)} h={128} label="Profit per week" name={(i) => (last.length - 1 - i ? `${last.length - 1 - i} weeks ago` : 'Last week')} fmt={(x) => money(x)} short={(i) => (i === 0 ? `${last.length} weeks ago` : i === last.length - 1 ? 'now' : '')} /></div>
      <H>Last week</H>
      <div class="panel">
        <KV k={u.kind === 'airline' ? 'Tickets and cargo' : 'Sales'} v={money(e.rev, true)} />
        {COSTS.map(([k, n, own]) => (e.cost[k] > 0.5 ? <KV key={k} k={own?.[u.kind] ?? n} v={`−${money(e.cost[k], true)}`} /> : null))}
        <KV sum k="Profit" v={money(e.profit, true)} tone={e.profit < 0 ? 'bad' : 'good'} />
      </div>
      <H side={`${Math.round(e.vol).toLocaleString('en-US')} ${WORDS[u.kind].vol}`}>Who comes</H>
      <div class="panel"><Parts fmt={(x) => pct(x / Math.max(1, e.seg.reduce((t, s) => t + s.n, 0)))} d={e.seg.map((s) => ({ name: segs.find((q) => q.id === s.id)?.name ?? s.id, v: s.n }))} />
        <div class="stack" style={{ marginTop: '10px' }}>
          {e.seg.map((s) => (s.plus || s.minus) && (
            <p class="t13 dim" key={s.id}><b style={{ color: 'var(--text)' }}>{segs.find((q) => q.id === s.id)?.name}</b>{s.plus && <> like the {s.plus}</>}{s.plus && s.minus && ','}{s.minus && <> dislike the {s.minus}</>}</p>
          ))}
        </div>
      </div>
      <H side="compared with an average place">Why people come</H>
      <div class="panel">
        {[...e.why].sort((a, b) => b.v - a.v).map((d) => (
          <div class="drive" key={d.label}>
            <span class="t13">{d.label}</span>
            <span class="axis"><i class={d.v >= 0 ? 'up' : 'dn'} style={{ width: `${(Math.abs(d.v) / reach) * 50}%` }} /></span>
            <b class="t13 num">{d.v > 0 ? '+' : ''}{pct(d.v)}</b>
          </div>
        ))}
      </div>
      <H>Building and value</H>
      <div class="panel stack">
        <div class="row between"><b class="t14">Condition</b><span class="t14 num">{pct(u.cond)}</span></div>
        <Bar v={u.cond} tone={u.cond < 0.6 ? 'bad' : u.cond < 0.8 ? 'warn' : undefined} />
        {fix > 400 && <Btn kind="dark" icon="paint-roller" onClick={() => run(() => fixUp(c, u), 'build')}>Renovate for {money(fix)}</Btn>}
      </div>
      <div class="panel">
        <KV k="Invested" v={money(u.spent)} />
        <KV k="Earned since opening" v={money(u.total)} tone={u.total < 0 ? 'bad' : undefined} />
        {y > 0 && <KV k="Return on the money per year" v={pct((y * 52) / Math.max(1, u.spent))} />}
        <KV k="A buyer would pay" v={money(v.got)} />
      </div>
      <Btn
        kind="quiet" icon="door-open"
        onClick={() => ask({
          tone: TONE[u.kind], title: `Sell this ${aUnit(u.kind)}?`, sub: placeName(u), yes: `Sell for ${money(v.got)}`, bad: true, icon: 'coins',
          body: `${money(v.got)} goes to ${c.name}. ${u.mgr ? `${u.mgr.name} and the team` : 'The team'} will find other work. ${AREAS[SITE[u.site].area].name} will forget you faster than you think.`,
          go: () => { run((gg) => { sellLocation(gg, c, u); return null; }, 'cash'); sfx('close'); back(); },
        })}
      >
        Sell this {aUnit(u.kind)}
      </Btn>
    </div>
  );
}
import { Sheet as AskCars } from '../kit/shell';
