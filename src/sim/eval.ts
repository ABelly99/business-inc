/** How a location performs. Pure functions: used for the weekly result, for forecasts, for managers and for rivals. */
import { AREAS, SITE } from '../city/grid';
import type { AreaId } from '../city/grid';
import {
  AMENITY, BEANS, CABINS, CAR, CITY, FOCUS, HOURS, KM, PLANE, PRODUCT, PROMOS, RATINGS, refFare, SEGS, STARS, STYLE,
} from './data/offers';
import { PROJECT } from './data/life';
import { TRAITS } from './data/people';
import { bossOf, group, YOU } from './own';
import { clamp } from './rng';
import type { Company, Costs, Driver, Game, Industry, RouteEval, SegResult, Unit, UnitEval, UnitOf, Weather } from './types';

export const PAY = { coffee: 760, hotel: 805, taxi: 830, airline: 880 } as const;
export const RANGE: Record<Industry, number> = { coffee: 95, hotel: 170, taxi: 230, airline: 1 };
const FARES = [16, 23.5, 18, 13.5];
/** How long a ride keeps a car busy: to the airport takes longer than to the office. */
const RIDE = [0.86, 1.24, 1, 0.84];
export const SHIFT_TARGET = 190;
/** Part of the shifts that find a driver when a shift pays this much. */
export const shiftsTaken = (pay: number) => clamp((pay / SHIFT_TARGET) ** 0.8, 0.3, 1);

export const summer = (week: number) => Math.cos((((week % 52) - 28) / 52) * Math.PI * 2);
/** Hot chocolate in the snow, cold brew in the heat: 1 = as popular as on average. */
export const inSeason = (x: { season?: number }, week: number) => 1 + (x.season ?? 0) * summer(week) * 0.6;
/** What the weather does to the number of guests. A cab loves what a café hates. */
export const SKY: Record<'coffee' | 'taxi', Record<Weather, number>> = { coffee: { clear: 1.02, cloud: 1, rain: 0.94, snow: 0.88 }, taxi: { clear: 0.98, cloud: 1, rain: 1.16, snow: 1.2 } };
export const has = (c: Company, lab: string) => c.hq.done.includes(lab);
export const floor = (c: Company, f: string) => c.hq.floors[f] ?? 0;
/** Extra people in an area: street events for some weeks, gifts to the city for good. */
export function buzzOf(g: Game, area: AreaId): number {
  let v = g.buzz[area]?.v ?? 0;
  for (const p of g.projects) v += PROJECT[p]?.lift[area] ?? 0;
  return v;
}
export const soft = (x: number) => 5 * (1 - Math.exp(-Math.max(0, x) / 2.65));
const fxOf = (u: Unit, k: string) => u.fx.reduce((s, f) => s + (f.k === k ? f.v : 0), 0) + (u.mgr ? (TRAITS[u.mgr.trait]?.fx[k] ?? 0) : 0);
export const menuSlots = (sqft: number) => clamp(4 + Math.floor(sqft / 260), 5, 14);
export const amenSlots = (rooms: number) => clamp(2 + Math.floor(rooms / 22), 2, 8);
export const carsOf = (u: UnitOf<'taxi'>) => Object.values(u.cfg.fleet).reduce((a, b) => a + b, 0);

/** Demand can never fill a place completely; the closer to full, the more people give up. */
const fill = (want: number, cap: number, k = 6) => {
  if (cap <= 0 || want <= 0) return 0;
  const x = want / cap;
  return (cap * x) / (1 + x ** k) ** (1 / k);
};

// ---------- choice model ----------
/** Above the price that people find normal, every further step hurts more. */
const dear = (pe: number, ratio: number) => {
  const l = Math.log(ratio);
  return -pe * (l + 0.9 * Math.max(0, l) ** 2);
};
interface Terms {
  price: number;
  a: number;
  b: number;
  c: number;
  offer: number;
  promo: number;
  brand: number;
  link: number;
}
interface Crowd {
  want: number;
  share: number[];
  att: number[];
  seg: SegResult[];
  why: Driver[];
}
function choose(kind: Industry, P: number[], T: Terms[], outside: number, comp: number[]): Crowd {
  const names = SEGS[kind];
  const rt = RATINGS[kind];
  const label: Record<keyof Terms, string> = { price: 'price', a: rt[1].toLowerCase(), b: rt[2].toLowerCase(), c: rt[3].toLowerCase(), offer: kind === 'coffee' ? 'menu' : 'offer', promo: 'promotion', brand: 'name', link: 'group' };
  const att: number[] = [];
  const share: number[] = [];
  const seg: SegResult[] = [];
  let want = 0;
  let tot = 0;
  const eff: Partial<Record<keyof Terms | 'rivals', number>> = {};
  P.forEach((p, i) => {
    const t = T[i];
    let u = 0;
    for (const k in t) u += t[k as keyof Terms];
    const a = Math.exp(clamp(u, -4, 3));
    const s = a / (a + outside + comp[i]);
    att.push(a);
    share.push(s);
    want += p * s;
    tot += p;
    let hi = -9;
    let lo = 9;
    let plus = '';
    let minus = '';
    for (const k of ['price', 'a', 'b', 'c', 'offer'] as const) {
      if (t[k] > hi) [hi, plus] = [t[k], label[k]];
      if (t[k] < lo) [lo, minus] = [t[k], label[k]];
    }
    seg.push({ id: names[i].id, n: p * s, share: s, plus: hi > 0.04 ? plus : '', minus: lo < -0.04 ? minus : '' });
    for (const k in t) eff[k as keyof Terms] = (eff[k as keyof Terms] ?? 0) + p * t[k as keyof Terms] * (1 - s);
    eff.rivals = (eff.rivals ?? 0) + p * Math.log((a + outside) / (a + outside + comp[i]));
  });
  const L: [keyof typeof eff, string][] = [['price', 'Price'], ['a', rt[1]], ['b', rt[2]], ['c', rt[3]], ['offer', kind === 'coffee' ? 'Menu' : 'Offer'], ['promo', 'Promotion'], ['brand', 'Known name'], ['link', 'Your group'], ['rivals', 'Rivals nearby']];
  const why = L.map(([k, l]) => ({ label: l, v: Math.exp((eff[k] ?? 0) / Math.max(1, tot)) - 1 })).filter((d) => Math.abs(d.v) >= 0.005);
  return { want, share, att, seg, why };
}

/** Pull of competing places, weighted by how close they are. */
export function pull(g: Game, u: Unit): number[] {
  const n = SEGS[u.kind].length;
  const out = new Array(n).fill(0);
  if (u.kind === 'airline') return out;
  const s = SITE[u.site];
  const R = RANGE[u.kind];
  for (const id of g.order) {
    const c = g.cos[id];
    if (!c || c.dead) continue;
    for (const v of c.units) {
      if (v.kind !== u.kind || v.id === u.id || v.build > 0 || !v.last) continue;
      const q = SITE[v.site];
      const o = Math.exp(-(((q.x - s.x) ** 2 + (q.z - s.z) ** 2) / (R * R)));
      if (o < 0.03) continue;
      const aw = 0.4 + 0.6 * v.aw;
      for (let i = 0; i < n; i++) out[i] += o * (v.last.att[i] ?? 0) * aw;
    }
  }
  return out;
}

export interface Link {
  label: string;
  v: number;
}
/** What the other companies in the same group do for this location. */
export function links(g: Game, u: Unit): Link[] {
  const out: Link[] = [];
  const s = SITE[u.site];
  const near = (x: Unit, d: number) => {
    const q = SITE[x.site];
    return Math.hypot(q.x - s.x, q.z - s.z) < d;
  };
  let hotels = 0;
  let depots = 0;
  let cafes = 0;
  let air = 0;
  let rooms = 0;
  for (const c of group(g, u.co)) {
    for (const x of c.units) {
      if (x.build > 0) continue;
      if (x.kind === 'hotel') {
        rooms += x.cfg.rooms;
        if (near(x, 190)) hotels++;
      } else if (x.kind === 'taxi') {
        if (near(x, 260)) depots++;
      } else if (x.kind === 'coffee') {
        if (near(x, 120)) cafes++;
      } else air += x.last?.vol ?? 0;
    }
    if (c.ext?.perk === 'press') out.push({ label: `${c.name} writes about you`, v: 0.05 });
  }
  const flyers = Math.min(1, air / 9000);
  if (u.kind === 'coffee') {
    if (hotels) out.push({ label: 'Guests from your hotels', v: Math.min(0.16, hotels * 0.06) });
    if (flyers) out.push({ label: 'Vouchers on your boarding passes', v: 0.05 * flyers });
  } else if (u.kind === 'hotel') {
    if (flyers) out.push({ label: 'Your airline sells your rooms', v: 0.14 * flyers });
    if (depots) out.push({ label: 'Rides from your taxis', v: 0.04 });
    if (cafes) out.push({ label: 'Breakfast from your cafés', v: 0.03 });
  } else if (u.kind === 'taxi') {
    if (hotels) out.push({ label: 'Calls from your hotels', v: Math.min(0.2, hotels * 0.07) });
    if (flyers) out.push({ label: 'Airport runs for your airline', v: 0.14 * flyers });
  } else {
    if (rooms) out.push({ label: 'Flight and hotel packages', v: Math.min(0.12, rooms / 1600) });
    if (depots || cafes) out.push({ label: 'Rides and coffee included', v: 0.02 });
  }
  return out;
}
const linkSum = (l: Link[]) => l.reduce((s, x) => s + x.v, 0);

/** Everything around a location that does not change while you move a slider. */
export interface Around {
  comp: number[];
  link: number;
  perks: Set<string>;
  tired: number;
  sky?: Record<string, [number, number]>;
}
export function around(g: Game, c: Company, u: Unit): Around {
  const perks = new Set<string>();
  for (const x of group(g, c.id)) if (x.ext?.perk) perks.add(x.ext.perk);
  const help = !c.ai && g.you.perks.includes('chain') ? 1.33 : 1;
  return { comp: pull(g, u), link: linkSum(links(g, u)) * help, perks, tired: stretch(g, c, u), sky: u.kind === 'airline' ? sky(g, c.id) : undefined };
}
/** The economy as a company feels it. */
const feel = (g: Game, c: Company) => (!c.ai && g.you.perks.includes('crisis') && g.eco.conf < 1 ? { ...g.eco, conf: 1 - (1 - g.eco.conf) * 0.67 } : g.eco);
const shiftOf = (g: Game, c: Company, u: Unit) => (u.act.includes('shift') ? (!c.ai && g.you.perks.includes('host') ? 2 : 1) : 0);
const seg4 = (p: Set<string>, kind: Industry): number[] => {
  if (kind === 'hotel') return [0, (p.has('toys') ? 0.08 : 0) + (p.has('shows') ? 0.08 : 0), p.has('shows') ? 0.1 : 0, p.has('toys') ? 0.05 : 0];
  if (kind === 'coffee') return [p.has('delivery') ? 0.1 : 0, 0, 0, 0];
  return [0, 0, 0, 0];
};

/** Locations that you look after yourself; more than two is a stretch. `all` counts the ones that are being built, too. */
export function handsOn(g: Game, all = false): Unit[] {
  const out: Unit[] = [];
  for (const id of g.order) {
    const c = g.cos[id];
    if (!c || c.dead || c.ceo || c.hq.exec.coo) continue;
    if (!c.units.length || bossOf(g, id) !== YOU) continue;
    for (const u of c.units) if (!u.mgr && (all || u.build <= 0)) out.push(u);
  }
  return out;
}
const limit = (g: Game) => 2 + (g.you.perks.includes('stamina') ? 2 : 0);
function stretch(g: Game, c: Company, u: Unit): number {
  if (u.mgr || c.ceo || c.hq.exec.coo || c.ai) return 0;
  const list = handsOn(g);
  // a plan counts itself and everything that opens before it
  const n = list.includes(u) ? list.length : handsOn(g, true).filter((x) => x !== u).length + 1;
  const over = n - limit(g);
  return over > 0 ? Math.min(0.9, over * 0.16) : 0;
}

const promoOf = (u: Unit) => {
  const L = PROMOS[u.kind];
  const seg = new Array(SEGS[u.kind].length).fill(0);
  let aw = 0;
  let cost = 0;
  const size = u.kind === 'hotel' ? 0.6 + u.cfg.rooms / 70 : u.kind === 'taxi' ? 0.7 + carsOf(u) / 16 : u.kind === 'airline' ? 0.55 + u.cfg.planes.length / 4 : 0.8 + 1.3 * SITE[u.site].traffic;
  for (const p of L) {
    const l = u.promo[p.id] ?? 0;
    if (!l) continue;
    aw += p.aw[l - 1];
    cost += p.cost[l - 1] * size;
    p.seg.forEach((v, i) => {
      seg[i] += v * [0.55, 0.82, 1][l - 1];
    });
  }
  return { aw: 0.5 * (1 - Math.exp(-aw / 0.42)), cost, seg: seg.map((v) => 0.24 * (1 - Math.exp(-v / 0.24))) };
};
const awAim = (c: Company, u: Unit, aw: number) => clamp(0.2 + 0.42 * c.brand + aw + 0.07 * (score(u) - 3) + fxOf(u, 'aw'), 0.08, 1);
/** One number out of the four slow ratings. */
export function score(u: Unit): number {
  const w = u.kind === 'airline' ? [0.24, 0.26, 0.3, 0.2] : [0.22, 0.28, 0.28, 0.22];
  return u.r4.reduce((s, r, i) => s + r * w[i], 0);
}
const none: Costs = { goods: 0, wages: 0, mgr: 0, rent: 0, promo: 0, other: 0, dep: 0 };
const sumCost = (c: Costs) => c.goods + c.wages + c.mgr + c.rent + c.promo + c.other + c.dep;
const opsCut = (c: Company) => [0, 0.04, 0.08, 0.12][floor(c, 'ops')];

// ---------- who passes by ----------
// People who could come to an address in an ordinary week, by kind of guest: before weather, season, economy and street parties.
type Spot = (typeof SITE)[string];
const sum4 = (x: number[]) => x.reduce((a, b) => a + b, 0);
const boroOf = (s: Spot) => ({ Manhattan: 1, Queens: 0.92, Brooklyn: 0.9 })[AREAS[s.area].boro];
const forCoffee = (s: Spot) => {
  const a = AREAS[s.area];
  return (3150 + 4350 * s.traffic) * (0.55 + 0.55 * a.office + 0.6 * a.tourist + 0.1 * a.night);
};
const forHotel = (s: Spot) => {
  const a = AREAS[s.area];
  return [a.office * 1.02, a.tourist, (a.night + a.wealth) * 0.35, a.student * 0.24 + a.tourist * 0.24 + 0.08].map((x) => x * (345 + 475 * s.traffic));
};
const forTaxi = (s: Spot) => {
  const a = AREAS[s.area];
  return [a.office * 0.95, a.tourist * 1.05 + (a.boro === 'Queens' ? 0.3 : 0), a.night * 0.95, a.resident * 0.5].map((x) => x * (3900 + 3500 * s.traffic) * boroOf(s));
};
/** The same as one number for the sheet of an address. */
export function crowd(site: string): number {
  const s = SITE[site];
  return s.kind === 'lot' ? sum4(forHotel(s)) : s.kind === 'garage' ? sum4(forTaxi(s)) : forCoffee(s);
}

// ---------- coffee ----------
/** Chance that a drink with popularity 1 is what a guest came for. */
const FAVOURITE = 0.64;
/** Service and spare parts of the machine, per week. */
const CARE = [0, 50, 120, 230, 400];
function coffee(g: Game, co: Company, u: UnitOf<'coffee'>, ar: Around): UnitEval {
  const s = SITE[u.site];
  const a = AREAS[s.area];
  const c = u.cfg;
  const su = summer(g.week);
  const eco = feel(g, co);
  const h = HOURS[c.hours];
  const buzz = 1 + buzzOf(g, s.area);
  const wx = SKY.coffee[g.weather];
  const base = forCoffee(s);
  const mix = [a.office, a.tourist, a.resident * 0.8, a.student * 0.7];
  const sum = mix.reduce((x, y) => x + y, 0);
  const day = mix.map((m, i) => ((base * m) / sum) * h.seg[i]);
  const P = day.map((x) => x * wx * buzz);
  P[1] *= eco.tour * (1 + 0.16 * su);
  P[3] *= 1 - 0.18 * Math.max(0, su);
  P[1] += base * h.night * a.night * 0.4;
  P[3] += base * h.night * a.night * 0.6;

  const items = c.menu.map((i) => PRODUCT[i]).filter(Boolean);
  const drinks = items.filter((i) => i.kind === 'drink');
  const extras = items.filter((i) => i.kind !== 'drink');
  const beans = BEANS[c.beans];
  const roast = has(co, 'roast') ? 0.9 : 1;
  const seasonal = (x: { season?: number }) => inSeason(x, g.week);
  const wt = (0.84 + 0.36 * a.wealth) * (0.5 + 0.5 * eco.conf);
  // in a beautiful room the same cup may cost more, most of all where money lives
  const room = 1 + (0.03 + 0.05 * a.wealth) * (u.r4[3] - 3.7) + ((STYLE[c.style].lux ?? 0) + beans.lux) * (a.wealth - 0.5);
  const pr = promoOf(u);
  const ln = ar.link;
  const over = Math.max(0, items.length - 5) * 0.03;
  const styleFit = STYLE[c.style].fit;
  const bill: number[] = [];
  const goods: number[] = [];
  const load: number[] = [];
  const plus4 = seg4(ar.perks, 'coffee');
  // who finds something to drink here: every drink is somebody's favourite, and coffee is most people's
  const found = SEGS.coffee.map((_, i) => 1 - drinks.reduce((t, x) => t * (1 - Math.min(0.9, FAVOURITE * x.pop[i] * seasonal(x))), 1));
  const T: Terms[] = SEGS.coffee.map((d, i) => {
    let pop = 0;
    let p = 0;
    let k = 0;
    let l = 0;
    for (const x of drinks) {
      const w = x.pop[i] * seasonal(x);
      pop += w;
      p += w * x.price;
      k += w * x.cost * (x.id === 'tea' || x.id === 'smoothie' || x.id === 'choc' ? 1 : beans.mul * eco.beans * roast);
      l += w * x.load;
    }
    pop = Math.max(0.01, pop);
    const raw = extras.reduce((t, x) => t + x.pop[i], 0);
    const damp = 1 / (1 + raw * 0.75) / c.price ** 0.7;
    let fp = 0;
    let fk = 0;
    let fl = 0;
    for (const x of extras) {
      const w = x.pop[i] * damp;
      fp += w * x.price;
      fk += w * x.cost;
      fl += w * x.load;
    }
    bill.push((p / pop + fp) * c.price);
    goods.push(k / pop + fk);
    load.push((l / pop + fl) * (1 + over));
    return {
      price: dear(d.pe, c.price / (d.tol * wt * room)),
      a: 0.34 * d.w[1] * (u.r4[1] - 3),
      b: 0.31 * d.w[2] * (u.r4[2] - 3),
      c: 0.34 * d.w[3] * (u.r4[3] - 3.2) + styleFit[i] * 0.25,
      offer: Math.log(Math.max(0.02, found[i])) - 0.17 + 0.12 * Math.min(1.2, raw) + 0.1 * drinks.reduce((t, x) => t + (x.lab ? x.pop[i] : 0), 0),
      promo: pr.seg[i] + plus4[i],
      brand: 0.8 * co.brand - 0.08,
      link: ln,
    };
  });
  const m = choose('coffee', P, T, 2.5, ar.comp);
  const known = 0.4 + 0.6 * u.aw;
  let want = m.want * known;
  const shift = shiftOf(g, co, u);
  const n = u.staff.n + shift * 1.2;
  const short = n < h.min ? n / h.min : 1;
  want *= short;
  const sumN = m.seg.reduce((x, q) => x + q.n, 0) || 1;
  const av = (v: number[]) => m.seg.reduce((x, q, i) => x + q.n * v[i], 0) / sumN;
  const speed = (0.76 + 0.09 * c.equip + 0.42 * u.staff.skill) * (has(co, 'app') ? 1.12 : 1) * (1 + (STYLE[c.style].quick ?? 0));
  const cap = (n * 600 * speed * h.serve) / av(load);
  const vol = fill(want, cap);
  const util = cap > 0 ? want / cap : 2;
  const avg = av(bill);
  const rev = vol * avg;
  const mg = u.mgr?.sk;
  const cost: Costs = {
    goods: vol * av(goods) * (1.05 + 0.012 * Math.max(0, items.length - 5)) * (1 - opsCut(co)) * (1 - fxOf(u, 'goods')) * (ar.perks.has('bakery') ? 0.92 : 1) * (ar.perks.has('dairy') ? 0.96 : 1) * (ar.perks.has('drinks') ? 0.94 : 1),
    wages: u.staff.n * PAY.coffee * u.staff.wage * h.wage,
    mgr: u.mgr?.pay ?? 0,
    rent: u.rent * (ar.perks.has('rent') ? 0.9 : 1),
    promo: pr.cost,
    other: 480 + s.size * 0.62 + rev * 0.026 + CARE[c.equip],
    dep: u.book / 364,
  };
  const wait = util > 0.82 ? Math.min(2.2, (util - 0.82) * 3) : 0;
  const tolAvg = SEGS.coffee.reduce((t, d, i) => t + d.tol * mix[i], 0) / sum;
  const fit = clamp(av(found) * 2.5 - 1.5, 0, 1);
  const aim = [
    clamp(3.55 - 3.6 * Math.log(c.price / (tolAvg * wt * room)) + 0.2 * (u.r4[1] - 3), 0.6, 5),
    soft(1.63 + beans.q + 0.28 * c.equip + 1.05 * u.staff.skill + (has(co, 'roast') ? 0.45 : 0) + (has(co, 'recipe') ? 0.6 : 0) + 0.03 * (mg?.product ?? 0) + 0.35 * fit + fxOf(u, 'product')),
    clamp(soft(1.31 + 1.7 * u.staff.skill + 1.15 * u.staff.morale + 0.14 * c.equip + 0.05 * (mg?.people ?? 0) + shift * 0.6 + fxOf(u, 'service')) - wait - ar.tired, 0.5, 5),
    soft(0.74 + 0.8 * c.level + 1.0 * u.cond + 0.9 * av([...styleFit]) + 0.1 * (u.promo.music ?? 0) + fxOf(u, 'mood')),
  ];
  const profit = rev - sumCost(cost);
  const why = [{ label: 'Location', v: base / 6800 - 1 }, ...m.why, { label: 'People know you', v: known / 0.8 - 1 }, { label: 'Season and weather', v: P.reduce((x, y) => x + y, 0) / (day.reduce((x, y) => x + y, 0) + base * h.night * a.night) - 1 }];
  if (ar.tired) why.push({ label: 'You are stretched', v: -ar.tired * 0.25 });
  return { vol, want, cap, util, lost: Math.max(0, want - vol), rev, extra: 0, cost, profit, aim, score: score(u), seg: scale(m.seg, vol), why, avg, att: m.att, awAim: awAim(co, u, pr.aw), mem: 0 };
}
const scale = (seg: SegResult[], vol: number): SegResult[] => {
  const t = seg.reduce((x, s) => x + s.n, 0) || 1;
  return seg.map((s) => ({ ...s, n: (s.n / t) * vol }));
};

// ---------- hotel ----------
export function hotelNeed(co: Company, u: UnitOf<'hotel'>) {
  return (u.cfg.rooms / STARS[u.cfg.star].per) * (has(co, 'checkin') ? 0.9 : 1);
}
export const hotelRef = (u: UnitOf<'hotel'>) => STARS[u.cfg.star].ref * (0.72 + 0.34 * AREAS[SITE[u.site].area].rent);
function hotel(g: Game, co: Company, u: UnitOf<'hotel'>, ar: Around): UnitEval {
  const s = SITE[u.site];
  const a = AREAS[s.area];
  const c = u.cfg;
  const st = STARS[c.star];
  const eco = feel(g, co);
  const su = summer(g.week);
  const woy = g.week % 52;
  const holiday = woy >= 45 && woy <= 51 ? 0.3 : woy < 7 ? -0.18 : 0;
  const buzz = 1 + buzzOf(g, s.area) * 0.8;
  const who = forHotel(s);
  const P = [
    who[0] * (0.55 + 0.45 * eco.conf) * (holiday > 0 ? 0.85 : 1),
    who[1] * eco.tour * (1 + 0.16 * su + holiday),
    who[2] * (1 + 0.12 * su + holiday * 0.7),
    who[3] * eco.tour * (1 + 0.2 * su),
  ].map((p) => p * buzz);
  const ref = hotelRef(u) * (0.6 + 0.4 * eco.conf);
  const amen = c.amen.map((i) => AMENITY[i]).filter(Boolean);
  const pts = amen.reduce((t, x) => t + x.pts, 0);
  const lux = (c.star - 3) * (a.wealth - 0.74) * 1.5;
  const pr = promoOf(u);
  const ln = ar.link;
  const plus4 = seg4(ar.perks, 'hotel');
  const T: Terms[] = SEGS.hotel.map((d, i) => ({
    price: dear(d.pe, c.rate / (ref * d.tol)),
    a: 0.33 * d.w[1] * (u.r4[1] - 3),
    b: 0.38 * (0.55 + 0.15 * c.star) * d.w[2] * (u.r4[2] - 3),
    c: 0.24 * d.w[3] * (u.r4[3] - 3),
    offer: st.fit[i] + lux + 0.9 * Math.min(0.7, amen.reduce((t, x) => t + x.seg[i] * (x.id === 'roof' ? 1 + 0.5 * su : 1), 0)) - 0.12,
    promo: pr.seg[i] + plus4[i],
    brand: 0.85 * co.brand - 0.08,
    link: ln,
  }));
  const m = choose('hotel', P, T, 2.4, ar.comp);
  const known = 0.4 + 0.6 * u.aw;
  const want = m.want * known;
  const need = hotelNeed(co, u);
  const shift = shiftOf(g, co, u) * 1.5;
  const ratio = (u.staff.n + shift) / need;
  // a room that nobody has cleaned cannot be sold again
  const cap = c.rooms * 7 * clamp(ratio / 0.62, 0.04, 1);
  const vol = fill(want, cap * 0.985, 4);
  const util = vol / (c.rooms * 7);
  const rate = c.rate * (has(co, 'yield') ? 1.06 : 1);
  const roomRev = vol * rate;
  const spend = 0.8 + 0.12 * c.star;
  const pullA = { office: a.office, tourist: a.tourist, resident: a.resident, night: a.night, wealth: a.wealth };
  const extra = amen.reduce((t, x) => t + vol * x.perNight * spend + (x.local ? x.local[1] * pullA[x.local[0]] * (0.4 + 0.2 * u.r4[3]) * known : 0), 0);
  const rev = roomRev + extra;
  const commission = roomRev * 0.13 * (has(co, 'direct') ? 0.67 : 1) * (1 - 0.35 * co.brand) + roomRev * 0.012 * (u.promo.sites ?? 0);
  const cost: Costs = {
    goods: (vol * st.night + extra * 0.34) * (1 - opsCut(co)) * (1 - fxOf(u, 'goods')),
    wages: u.staff.n * PAY.hotel * u.staff.wage,
    mgr: u.mgr?.pay ?? 0,
    rent: s.price * 0.00022,
    promo: pr.cost,
    other: c.rooms * (20 + 8 * c.star) * (has(co, 'energy') ? 0.75 : 1) * (ar.perks.has('power') ? 0.85 : 1) + amen.reduce((t, x) => t + x.run, 0) + commission,
    dep: u.book / 1352,
  };
  const mg = u.mgr?.sk;
  const tolAvg = 1.03;
  const others = (u.r4[1] + u.r4[2] + u.r4[3]) / 3;
  const aim = [
    clamp(3.4 - 3.1 * Math.log(c.rate / (ref * tolAvg)) + 0.35 * (others - 3), 0.6, 5),
    soft(1.05 + 1.75 * u.cond + 0.12 * c.star + (has(co, 'sleep') ? 0.5 : 0) + 0.04 * (mg?.product ?? 0) + fxOf(u, 'product')),
    clamp(soft(1.0 + 1.7 * u.staff.skill + 1.0 * u.staff.morale + 0.05 * (mg?.people ?? 0) + 0.55 * Math.min(1.25, ratio) + fxOf(u, 'service') + shift * 0.2) - (ratio < 0.9 ? (0.9 - ratio) * 3.6 : 0) - ar.tired, 0.5, 5),
    clamp(3 + (pts - st.pts) * 0.62 + fxOf(u, 'mood'), 0.8, 5),
  ];
  const why = [{ label: 'Location', v: P.reduce((x, y) => x + y, 0) / 1140 - 1 }, ...m.why, { label: 'People know you', v: known / 0.8 - 1 }, { label: 'Season', v: 0.16 * su * 0.5 + holiday * 0.6 }];
  return { vol, want, cap, util, lost: Math.max(0, want - vol), rev, extra, cost, profit: rev - sumCost(cost), aim, score: score(u), seg: scale(m.seg, vol), why, avg: rate, att: m.att, awAim: awAim(co, u, pr.aw), mem: 0 };
}

// ---------- taxi ----------
export const crewNeed = (u: UnitOf<'taxi'>) => Math.max(1, carsOf(u) / 5.5);
function taxi(g: Game, co: Company, u: UnitOf<'taxi'>, ar: Around): UnitEval {
  const s = SITE[u.site];
  const a = AREAS[s.area];
  const c = u.cfg;
  const eco = feel(g, co);
  const cars = carsOf(u);
  const wet = g.weather === 'rain' || g.weather === 'snow';
  const wx = SKY.taxi[g.weather];
  const buzz = 1 + buzzOf(g, s.area);
  const who = forTaxi(s).map((x) => x * wx * buzz);
  const su = summer(g.week);
  const P = [who[0] * (0.5 + 0.5 * eco.conf), who[1] * eco.tour * (1 + 0.14 * su), who[2], who[3]];
  const parts = Object.entries(c.fleet).filter(([, n]) => n > 0);
  const w = (f: (m: (typeof CAR)[string]) => number) => (cars ? parts.reduce((t, [k, n]) => t + f(CAR[k]) * n, 0) / cars : 0);
  const q = w((m) => m.q);
  const robo = w((m) => (m.id === 'robo' ? 1 : 0));
  const elec = w((m) => (m.electric ? 1 : 0));
  const lift = w((m) => m.fare) ** 0.7;
  const focus = FOCUS.find((f) => f.id === c.focus) ?? FOCUS[0];
  const surge = c.surge && wet ? 1.28 : 1;
  const fareEff = c.fare * surge;
  const pr = promoOf(u);
  const ln = ar.link;
  const wt = (0.9 + 0.2 * a.wealth) * (0.55 + 0.45 * eco.conf);
  const T: Terms[] = SEGS.taxi.map((d, i) => ({
    price: dear(d.pe, (c.fare * lift * (1 + (surge - 1) * 0.35)) / (d.tol * wt)),
    a: 0.26 * d.w[1] * (u.r4[1] - 3),
    b: 0.36 * d.w[2] * (u.r4[2] - 3),
    c: 0.3 * d.w[3] * (u.r4[3] - 3),
    offer: w((m) => m.seg[i]) + focus.seg[i] + (has(co, 'ride') ? 0.13 : 0),
    promo: pr.seg[i],
    brand: 0.85 * co.brand - 0.08,
    link: ln,
  }));
  const m = choose('taxi', P, T, 2.5, ar.comp);
  const known = 0.4 + 0.6 * u.aw;
  const want = cars ? m.want * known : 0;
  const crew = (u.staff.n + shiftOf(g, co, u) * 1.4) / crewNeed(u);
  // drivers come when a shift pays
  const avail = shiftsTaken((u.mem || SHIFT_TARGET) * (1 + 0.025 * floor(co, 'people')));
  const up = (0.84 + 0.16 * Math.min(1, u.cond * Math.min(1.1, crew))) * (1 + opsCut(co) / 2);
  const perCar = 14 * 17 * (1 + focus.trips) * (has(co, 'dispatch') ? 1.1 : 1) * (1 + (has(co, 'charge') ? 0.12 * elec : 0)) * up * (avail * (1 - robo) + 1.18 * robo);
  const sumN = m.seg.reduce((x, z) => x + z.n, 0) || 1;
  const long = m.seg.reduce((x, z, i) => x + z.n * RIDE[i], 0) / sumN || 1;
  const cap = (cars * perCar) / long;
  const vol = fill(want, cap, 5);
  const util = cap ? want / cap : 0;
  const avg = (m.seg.reduce((x, z, i) => x + z.n * FARES[i], 0) / sumN) * w((x) => x.fare) * fareEff;
  const rev = vol * avg;
  const extra = has(co, 'ads') ? 85 * cars : 0;
  const drivers = rev * c.split * (1 - robo);
  const shifts = Math.max(1, cars * (1 - robo) * 14 * avail);
  const mem = (drivers / shifts) || SHIFT_TARGET;
  const cost: Costs = {
    goods: vol * long * parts.reduce((t, [k, n]) => t + (CAR[k].energy * (CAR[k].electric ? 1 : eco.fuel) * n) / cars, 0) * (1 - opsCut(co)) * (1 - fxOf(u, 'goods')) * (ar.perks.has('fuel') ? 0.85 : 1),
    wages: drivers + u.staff.n * PAY.taxi * u.staff.wage,
    mgr: u.mgr?.pay ?? 0,
    rent: u.rent * (ar.perks.has('rent') ? 0.9 : 1),
    promo: pr.cost,
    other: 150 + cars * 92 + parts.reduce((t, [k, n]) => t + CAR[k].upkeep * n, 0) * (1.7 - 0.7 * u.cond) + rev * 0.03,
    dep: u.book / 260,
  };
  const mg = u.mgr?.sk;
  const supply = want > 0 ? cap / want : 2;
  const aim = [
    clamp(3.4 - 3.3 * Math.log(c.fare / wt) - (c.surge ? 0.15 : 0) + 0.15 * (q - 3), 0.6, 5),
    soft(0.42 + 0.72 * q + 0.9 * u.cond + 0.02 * (mg?.product ?? 0) + fxOf(u, 'product')),
    clamp(soft(1.42 + 0.7 * u.staff.skill + 0.4 * u.staff.morale + 9 * (c.split - 0.4) + 0.05 * (mg?.people ?? 0) + 0.7 * robo + fxOf(u, 'service')) - ar.tired, 0.5, 5),
    clamp(1.15 + 2.05 * Math.min(2.2, supply) ** 0.9 + fxOf(u, 'mood'), 0.8, 5),
  ];
  const why = [{ label: 'Location', v: P.reduce((x, y) => x + y, 0) / (10400 * wx * buzz) - 1 }, ...m.why, { label: 'People know you', v: known / 0.8 - 1 }, { label: 'Weather', v: wx - 1 }];
  return { vol, want, cap, util, lost: Math.max(0, want - vol), rev: rev + extra, extra, cost, profit: rev + extra - sumCost(cost), aim, score: score(u), seg: scale(m.seg, vol), why, avg, att: m.att, awAim: awAim(co, u, pr.aw), mem };
}

// ---------- airline ----------
export const HOURSWK = { prop: 88, jet: 92, long: 98, wide: 114 } as Record<string, number>;
/** Hours that one return flight keeps an aircraft busy. */
export function rotation(co: Company, type: string, city: string): number {
  const p = PLANE[type];
  const turn = (type === 'prop' ? 0.6 : type === 'wide' ? 1.5 : 0.85) * (has(co, 'turn') ? 0.5 : 1);
  return 2 * (KM[city] / p.speed + 0.62 + turn);
}
export const reaches = (type: string, city: string) => KM[city] <= PLANE[type].range;
/** Return flights per week that one aircraft can do. */
export const tripsPerWeek = (co: Company, type: string, city: string) => (reaches(type, city) ? Math.floor(HOURSWK[type] / rotation(co, type, city)) : 0);
/** Flying hours per type: used and available. */
export function airHours(co: Company, c: UnitOf<'airline'>['cfg']): Record<string, [number, number]> {
  const h: Record<string, [number, number]> = {};
  for (const p of c.planes) {
    h[p.t] ??= [0, 0];
    h[p.t][1] += HOURSWK[p.t] * (0.86 + 0.14 * p.cond);
  }
  for (const id in c.routes) {
    const r = c.routes[id];
    h[r.t] ??= [0, 0];
    h[r.t][0] += r.n * rotation(co, r.t, id);
  }
  return h;
}
/** Desk, ground handling and local marketing at the other end. */
export const station = (city: string) => Math.round(4500 + 2.2 * KM[city]);
export const airNeed = (freq: number, pax: number) => 5 + freq * 0.16 + pax / 1100;
/** Share of all travellers who think about a smaller airline at all. */
export const AIR_DEMAND = 1.22;
/** Airport tax for every passenger. */
const AIR_FEE = 13;
export const AIR_SALES = 0.1;
/** Rent of the lounge, and what every business passenger eats and drinks there. */
export const LOUNGE = [0, 6e3, 14e3, 28e3];
export const TREAT = [0, 8, 17, 28];
/** Control room, safety and spare parts: a base sum and one for every type of aircraft. */
export const AIR_BASE = 6e3;
export const AIR_TYPE = 8e3;
export const GATE_FLIGHTS = 48;
export const GATE_RENT = 8600;
/** Attraction of the other airlines on every city, so that it is only added up once. */
export function sky(g: Game, co: string): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  for (const id of g.order) {
    const o = g.cos[id];
    if (!o || o.dead || id === co || o.sector !== 'airline') continue;
    for (const v of o.units) {
      const q = v.last?.routes;
      if (v.kind !== 'airline' || !q) continue;
      for (const city in q) {
        const aw = 0.35 + 0.65 * (v.cfg.routes[city]?.aw ?? 0.5);
        out[city] ??= [0, 0];
        out[city][0] += (q[city].att[0] ?? 0) * aw;
        out[city][1] += (q[city].att[1] ?? 0) * aw;
      }
    }
  }
  return out;
}
/** Everything about an airline that is the same for all of its routes. */
export interface AirCtx {
  su: number;
  conf: number;
  tour: number;
  hol: number;
  cabin: number;
  seats: number;
  paxCost: number;
  fuel: number;
  care: number;
  lounge: number;
  /** pay level: pilots and cabin crew get it too */
  wage: number;
  allied: number;
  brand: number;
  link: number;
  promo: number[];
  r4: number[];
  sky: Record<string, [number, number]>;
}
export function airCtx(g: Game, co: Company, u: UnitOf<'airline'>, ar: Around, promo = promoOf(u).seg): AirCtx {
  const c = u.cfg;
  const eco = feel(g, co);
  const cab = CABINS[c.cabin];
  const cond = c.planes.length ? c.planes.reduce((t, p) => t + p.cond, 0) / c.planes.length : 1;
  const w = g.week % 52;
  return {
    su: summer(g.week), conf: 0.4 + 0.6 * eco.conf, tour: eco.tour, hol: w >= 46 && w <= 51 ? 0.12 : w < 6 ? -0.08 : 0, cabin: cab.q, seats: cab.seats * (has(co, 'slim') ? 1.04 : 1), paxCost: cab.pax * 11,
    fuel: eco.fuel * (has(co, 'wing') ? 0.94 : 1) * (ar.perks.has('fuel') ? 0.88 : 1), care: 1.35 - 0.35 * cond, lounge: c.lounge, wage: u.staff.wage, allied: has(co, 'alliance') ? 0.14 : 0, brand: co.brand, link: ar.link, promo, r4: u.r4,
    sky: ar.sky ?? {},
  };
}
export interface Leg extends RouteEval {
  fuel: number;
  crew: number;
  care: number;
  /** meals, bags, sales */
  serve: number;
  seg: SegResult[];
  why: Driver[];
  known: number;
}
/** One city: `f` return flights a week with one type of aircraft. */
export function leg(x: AirCtx, id: string, type: string, f: number, fareK: number, aw: number): Leg {
  const city = CITY[id];
  const t = PLANE[type];
  const km = KM[id];
  const block = km / t.speed + 0.62;
  const seats = f * t.seats * x.seats;
  const W = city.dem * AIR_DEMAND * (1 + city.season * x.su * 0.75 + x.hol);
  // an hour in a narrow seat is nothing, a night is
  const far = clamp(0.5 + 0.13 * block, 0.6, 1.9);
  const P = [W * city.biz * x.conf, W * (1 - city.biz) * (0.5 + 0.5 * x.tour) * x.conf];
  const o = x.sky[id];
  const comp = [city.comp * 1.3 + (o ? o[0] : 0), city.comp * 1.1 + (o ? o[1] : 0)];
  const T: Terms[] = SEGS.airline.map((d, i) => ({
    price: dear(d.pe, fareK / d.tol),
    a: 0.3 * far * d.w[1] * (x.r4[1] - 3),
    b: 0.36 * d.w[2] * (x.r4[2] - 3),
    c: 0.46 * d.w[3] * Math.log(Math.max(1, f) / 9),
    // a lounge promises what the seat has to keep
    offer: x.allied + (i === 0 ? 0.09 : 0.02) * x.lounge * (0.5 + 0.6 * x.cabin),
    promo: x.promo[i],
    brand: 0.5 * x.brand - 0.06,
    link: x.link,
  }));
  const m = choose('airline', P, T, 1.7, comp);
  const known = 0.35 + 0.65 * aw;
  const want = m.want * known;
  const pax = fill(want, seats * 0.97, 5);
  const mixB = m.seg[0].n / (m.seg[0].n + m.seg[1].n || 1);
  const fare = refFare(id) * fareK * (mixB * 1.25 + (1 - mixB) * 0.93);
  const rev = 2 * pax * fare * 1.045;
  const fuel = 2 * f * km * t.fuel * x.fuel;
  const crew = 2 * f * block * t.crew * (0.5 + 0.5 * x.wage);
  const care = 2 * f * (block * t.care * x.care + t.land) + 2 * pax * AIR_FEE + station(id);
  const serve = 2 * pax * (x.paxCost * (1 + km / 5500) + mixB * TREAT[x.lounge]);
  const cost = fuel + crew + care + serve;
  return { freq: f, seats, pax, lf: seats ? pax / seats : 0, rev, cost, profit: rev - cost, att: m.att, fare, want, fuel, crew, care, serve, seg: m.seg, why: m.why, known };
}
function airline(g: Game, co: Company, u: UnitOf<'airline'>, ar: Around): UnitEval {
  const c = u.cfg;
  const pr = promoOf(u);
  const x = airCtx(g, co, u, ar, pr.seg);
  const cab = CABINS[c.cabin];
  const hours = airHours(co, c);
  const cond = c.planes.length ? c.planes.reduce((t, p) => t + p.cond, 0) / c.planes.length : 1;
  let flights = 0;
  let cut = 1;
  const freq: Record<string, number> = {};
  for (const id in c.routes) {
    const r = c.routes[id];
    const [need, have] = hours[r.t];
    const k = need > have ? have / need : 1;
    const f = reaches(r.t, id) ? r.n * k : 0;
    freq[id] = f > 0.01 ? f : 0;
    if (freq[id]) cut = Math.min(cut, k);
    flights += freq[id];
  }
  const room = flights > c.gates * GATE_FLIGHTS ? (c.gates * GATE_FLIGHTS) / flights : 1;
  const routes: Record<string, RouteEval> = {};
  let [vol, want, cap, rev, goods, crew, care, freqSum, fareSum, whyW] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const seg: SegResult[] = SEGS.airline.map((d) => ({ id: d.id, n: 0, share: 0, plus: '', minus: '' }));
  const whyAcc: Record<string, number> = {};
  for (const id in c.routes) {
    const r = c.routes[id];
    if (!freq[id]) {
      routes[id] = { freq: 0, seats: 0, pax: 0, lf: 0, rev: 0, cost: 0, profit: 0, att: [0, 0], fare: refFare(id) * r.fare, want: 0 };
      continue;
    }
    const l = leg(x, id, r.t, freq[id] * room, r.fare, r.aw);
    routes[id] = { freq: l.freq, seats: l.seats, pax: l.pax, lf: l.lf, rev: l.rev, cost: l.cost, profit: l.profit, att: l.att, fare: l.fare, want: l.want };
    vol += 2 * l.pax;
    want += 2 * l.want;
    cap += 2 * l.seats;
    rev += l.rev;
    goods += l.fuel + l.serve;
    crew += l.crew;
    care += l.care;
    freqSum += l.freq;
    fareSum += l.fare * 2 * l.pax;
    l.seg.forEach((q, i) => {
      seg[i].n += 2 * q.n * l.known;
      seg[i].share += q.share * 2 * q.n;
      if (!seg[i].plus) seg[i].plus = q.plus;
      if (!seg[i].minus) seg[i].minus = q.minus;
    });
    for (const d of l.why) whyAcc[d.label] = (whyAcc[d.label] ?? 0) + d.v * l.want;
    whyW += l.want;
  }
  for (const q of seg) q.share = q.n ? q.share / q.n : 0;
  const lease = c.planes.reduce((t, p) => t + (p.own ? 0 : PLANE[p.t].lease), 0) * (ar.perks.has('planes') ? 0.88 : 1);
  const cost: Costs = {
    goods: goods * (1 - opsCut(co) * 0.4) * (1 - fxOf(u, 'goods') * 0.4),
    wages: crew + u.staff.n * PAY.airline * u.staff.wage,
    mgr: u.mgr?.pay ?? 0,
    rent: c.gates * GATE_RENT + lease,
    promo: pr.cost,
    other: care + rev * AIR_SALES + LOUNGE[c.lounge] + AIR_BASE + AIR_TYPE * new Set(c.planes.map((p) => p.t)).size,
    dep: u.book / 1040,
  };
  const need = airNeed(freqSum, vol);
  const ratio = u.staff.n / Math.max(1, need);
  const nR = Object.values(routes).filter((r) => r.freq > 0).length;
  const mg = u.mgr?.sk;
  const fareIdx = nR ? Object.keys(routes).reduce((t, k) => t + (routes[k].freq > 0 ? c.routes[k].fare : 0), 0) / nR : 1;
  const aim = [
    clamp(2.92 - 3.2 * Math.log(fareIdx) + 0.25 * cab.q, 0.6, 5),
    soft(1.35 + cab.q + 0.95 * cond + (has(co, 'wifi') ? 0.24 : 0) + 0.1 * c.lounge + 0.03 * (mg?.product ?? 0) + fxOf(u, 'product')),
    clamp(soft(0.45 + 1.3 * u.staff.skill + 1.3 * u.staff.morale + 0.8 * Math.min(1.15, ratio) + 0.75 * cond + 0.04 * (mg?.numbers ?? 0) + fxOf(u, 'service') + shiftOf(g, co, u) * 0.25) - (ratio < 0.85 ? (0.85 - ratio) * 3 : 0) - (room < 1 ? 0.5 : 0) - (1 - cut) * 3, 0.5, 5),
    nR ? clamp(1.35 + 0.95 * Math.log(1 + freqSum / nR / 3.2) + 0.05 * nR, 0.6, 5) : 1,
  ];
  const why = Object.entries(whyAcc).map(([label, v]) => ({ label, v: v / Math.max(1, whyW) })).filter((d) => Math.abs(d.v) > 0.005);
  return {
    vol, want, cap, util: cap ? vol / cap : 0, lost: Math.max(0, want - vol), rev, extra: rev * 0.043, cost, profit: rev - sumCost(cost), aim, score: score(u),
    seg: scale(seg, vol), why, avg: vol ? fareSum / vol : 0, att: [0, 0], awAim: awAim(co, u, pr.aw), mem: 0, routes, hours,
  };
}

export function evalUnit(g: Game, co: Company, u: Unit, ar: Around = around(g, co, u)): UnitEval {
  if (u.build > 0) return { vol: 0, want: 0, cap: 0, util: 0, lost: 0, rev: 0, extra: 0, cost: { ...none, rent: u.kind === 'hotel' ? 0 : u.rent }, profit: u.kind === 'hotel' ? 0 : -u.rent, aim: [3, 3, 3, 3], score: 3, seg: [], why: [], avg: 0, att: [], awAim: 0.2, mem: 0 };
  switch (u.kind) {
    case 'coffee':
      return coffee(g, co, u, ar);
    case 'hotel':
      return hotel(g, co, u, ar);
    case 'taxi':
      return taxi(g, co, u, ar);
    default:
      return airline(g, co, u, ar);
  }
}
export const costSum = sumCost;

/** Where skills and morale of the staff are heading. */
/** How hard the team works: from 1 on nobody gets a break. Guests keep a counter busy, rooms and cars keep the others busy. */
const strain = (c: Company, u: Unit, util: number) => (u.kind === 'hotel' ? (0.66 * hotelNeed(c, u)) / u.staff.n : u.kind === 'taxi' ? (0.8 * crewNeed(u)) / u.staff.n : util);
export function staffAims(g: Game, c: Company, u: Unit, util: number, healthy = false): [number, number] {
  const pf = floor(c, 'people');
  const mp = u.mgr?.sk.people ?? 0;
  const inv = c.ai ? 0.08 : 0;
  const skill = clamp(0.22 + 0.82 * (u.staff.wage - 0.8) + 0.02 * mp + 0.07 * pf + inv + fxOf(u, 'skill') + (g.you.perks.includes('mentor') && !c.ai ? 0.05 : 0), 0.1, 0.97);
  const morale = clamp(0.62 + 1.2 * (u.staff.wage - 1) + 0.024 * mp + 0.05 * pf + (healthy ? 0.08 : 0) - Math.max(0, strain(c, u, util) - 0.95) * 0.9, 0, 1);
  return [skill, morale];
}
/** Slow changes from one week to the next (the same for forecasts and for real). */
export function drift(g: Game, c: Company, u: Unit, e: UnitEval, pace = 1, healthy = false) {
  const by = (k: number) => 1 - (1 - k) ** pace;
  const [sk, mo] = staffAims(g, c, u, e.util, healthy);
  u.staff.skill += (sk - u.staff.skill) * by(floor(c, 'people') >= 2 ? 0.1 : 0.06);
  u.staff.morale += (mo - u.staff.morale) * by(0.16);
  for (let i = 0; i < 4; i++) u.r4[i] += (e.aim[i] - u.r4[i]) * by(0.17);
  u.aw += (e.awAim - u.aw) * by(0.13);
  if (e.mem) u.mem = (u.mem || e.mem) + (e.mem - (u.mem || e.mem)) * by(0.3);
  if (u.kind === 'airline' && e.routes) {
    for (const id in u.cfg.routes) {
      const r = u.cfg.routes[id];
      r.aw += (clamp(e.awAim + 0.1, 0.1, 1) - r.aw) * by(0.12);
    }
  }
}
export function cloneUnit<T extends Unit>(u: T): T {
  const c = { ...u, staff: { ...u.staff }, promo: { ...u.promo }, r4: [...u.r4], act: [] as string[], cfg: { ...u.cfg } } as T;
  if (c.kind === 'airline') {
    c.cfg.planes = c.cfg.planes.map((p) => ({ ...p }));
    c.cfg.routes = Object.fromEntries(Object.entries(c.cfg.routes).map(([k, v]) => [k, { ...v }]));
  } else if (c.kind === 'taxi') c.cfg.fleet = { ...c.cfg.fleet };
  else if (c.kind === 'coffee') c.cfg.menu = [...c.cfg.menu];
  else c.cfg.amen = [...c.cfg.amen];
  return c;
}
/** The next spring or autumn week: no summer guests, no holidays. */
const quiet = (week: number) => {
  const w = week % 52;
  return week - w + (w <= 15 ? 15 : w <= 41 ? 41 : 67);
};
/**
 * Plans count on ordinary weeks, because one snowy day must not decide for years.
 * A new place is planned without a season and without street parties, a running one in the season that it is in.
 */
function ordinary(g: Game, u: Unit): Game {
  const fresh = u.build > 0 || !u.hist.length;
  return { ...g, weather: 'cloud', week: fresh ? quiet(g.week) : g.week, buzz: fresh ? {} : g.buzz };
}
/** Several weeks as one: amounts are averaged, everything else comes from the first. */
function blend(list: [UnitEval, number][]): UnitEval {
  const sum = list.reduce((t, x) => t + x[1], 0);
  const mix = (f: (e: UnitEval) => number) => list.reduce((t, [e, w]) => t + f(e) * w, 0) / sum;
  const e = { ...list[0][0], cost: { ...list[0][0].cost } };
  for (const k of ['vol', 'want', 'cap', 'util', 'lost', 'rev', 'extra', 'profit', 'avg'] as const) e[k] = mix((x) => x[k]);
  for (const k of Object.keys(e.cost) as (keyof typeof e.cost)[]) e.cost[k] = mix((x) => x.cost[k]);
  return e;
}
/** Share of weeks with rain or snow. Taxis live from them. */
const WET = 0.28;
const anyWeather = (g: Game, co: Company, u: Unit, ar: Around): UnitEval => {
  const e = evalUnit(g, co, u, ar);
  return u.kind === 'taxi' ? blend([[e, 1 - WET], [evalUnit({ ...g, weather: 'rain' }, co, u, ar), WET]]) : e;
};
/** Staff, ratings and word of mouth after some months. A few big steps instead of many weeks. */
function settle(g: Game, co: Company, u: Unit, steps: number, ar: Around): Unit {
  const t = cloneUnit(u);
  t.build = 0;
  for (let i = 0; i < steps; i++) drift(g, co, t, evalUnit(g, co, t, ar), 9, ar.perks.has('health'));
  return t;
}
/** Puts a place into the state that it has after some good months. For companies that were in the city before you. */
export function mature(g0: Game, co: Company, u: Unit, steps = 6, ar: Around = around(g0, co, u)) {
  const t = settle(ordinary(g0, u), co, u, steps, ar);
  u.staff = t.staff;
  u.r4 = t.r4;
  u.aw = t.aw;
  u.mem = t.mem;
  if (u.kind === 'airline' && t.kind === 'airline') u.cfg.routes = t.cfg.routes;
}
/** The result of an ordinary week once everything has settled. */
export function settled(g0: Game, co: Company, u: Unit, steps = 6, ar: Around = around(g0, co, u)): UnitEval {
  const g = ordinary(g0, u);
  return anyWeather(g, co, settle(g, co, u, steps, ar), ar);
}
/** Weeks that stand for a whole year, from deep winter to the holidays. */
const YEAR = [3, 11, 20, 29, 38, 48];
/** The first year of a new place, averaged over all seasons, with some wear and the interior losing value. `fixed` is what gets built. */
export function firstYear(g0: Game, co: Company, u: Unit, fixed: number, steps = 6, ar: Around = around(g0, co, u)): UnitEval {
  const g = ordinary(g0, u);
  const t = settle(g, co, { ...u, cond: Math.min(u.cond, 0.86), book: u.book || fixed * 0.93 }, steps, ar);
  const y = g.week - (g.week % 52);
  return blend([[anyWeather(g, co, t, ar), 0.0001], ...YEAR.map((w): [UnitEval, number] => [anyWeather({ ...g, week: y + w }, co, t, ar), 1])]);
}
