/** Decisions that managers, executives and rivals make. They use the same forecasts that the player sees. */
import { SITE } from '../city/grid';
import { AMENITIES, brews, CABINS, CITIES, CITY, FOCUS, HOURS, KM, PLANE, PRODUCTS, PROMOS, STARS } from './data/offers';
import {
  AIR_SALES, airCtx, airHours, airNeed, amenSlots, around, cloneUnit, crewNeed, GATE_FLIGHTS, GATE_RENT, has, HOURSWK, hotelNeed, hotelRef, leg, menuSlots, PAY, reaches, rotation, settled,
} from './eval';
import type { AirCtx } from './eval';
import { clamp, gauss } from './rng';
import type { Company, Game, HotelCfg, Lvl, Skills, Stance, Unit, UnitEval, UnitOf } from './types';

type Field = keyof Skills;
interface Dial {
  field: Field;
  label: string;
  tries: ((u: Unit) => void)[];
}
const step = (v: number, s: number) => Math.round(v / s) * s;

/** All the knobs of a location that cost no building money. */
export function dials(co: Company, u: Unit, fine = false): Dial[] {
  const out: Dial[] = [];
  const mults = fine ? [0.97, 1.03] : [0.86, 0.93, 1.07, 1.14];
  const lvl = PROMOS[u.kind].flatMap((p) =>
    ([0, 1, 2, 3] as Lvl[]).filter((l) => l !== (u.promo[p.id] ?? 0) && Math.abs(l - (u.promo[p.id] ?? 0)) <= 2).map((l) => (x: Unit) => {
      x.promo[p.id] = l;
    }),
  );
  const staffTries = (base: number) => {
    const d = u.kind === 'coffee' ? [-2, -1, 1, 2] : [-Math.max(1, Math.round(base * 0.12)), -1, 1, Math.max(1, Math.round(base * 0.12))];
    return [...new Set(d)].map((n) => (x: Unit) => {
      x.staff.n = Math.max(1, x.staff.n + n);
    });
  };
  const wages = [-0.05, 0.05, 0.1].map((d) => (x: Unit) => {
    x.staff.wage = clamp(step(x.staff.wage + d, 0.05), 0.8, 1.5);
  });
  if (u.kind === 'coffee') {
    out.push({ field: 'numbers', label: 'price', tries: mults.map((m) => (x) => { if (x.kind === 'coffee') x.cfg.price = clamp(step(x.cfg.price * m, 0.01), 0.6, 1.9); }) });
    out.push({ field: 'people', label: 'staff', tries: staffTries(u.staff.n) });
    const can = PRODUCTS.filter((p) => !p.lab || has(co, p.lab));
    const slots = menuSlots(SITE[u.site].size);
    out.push({
      field: 'product', label: 'menu',
      tries: [
        ...can.filter((p) => !u.cfg.menu.includes(p.id)).map((p) => (x: Unit) => {
          if (x.kind === 'coffee' && x.cfg.menu.length < slots) x.cfg.menu.push(p.id);
        }),
        ...u.cfg.menu.map((id) => (x: Unit) => {
          if (x.kind !== 'coffee' || x.cfg.menu.length <= 3) return;
          const rest = x.cfg.menu.filter((m) => m !== id);
          if (brews(rest)) x.cfg.menu = rest;
        }),
        ...(u.cfg.menu.length >= slots ? u.cfg.menu.flatMap((id) => can.filter((p) => !u.cfg.menu.includes(p.id)).map((p) => (x: Unit) => {
          if (x.kind !== 'coffee') return;
          const other = x.cfg.menu.map((m) => (m === id ? p.id : m));
          if (brews(other)) x.cfg.menu = other;
        })) : []),
      ],
    });
    out.push({ field: 'product', label: 'beans', tries: ([0, 1, 2] as const).map((b) => (x) => { if (x.kind === 'coffee') x.cfg.beans = b; }) });
    out.push({ field: 'people', label: 'wages', tries: wages });
    out.push({ field: 'numbers', label: 'opening hours', tries: ([0, 1, 2] as const).map((b) => (x) => { if (x.kind === 'coffee') x.cfg.hours = b; }) });
  } else if (u.kind === 'hotel') {
    out.push({ field: 'numbers', label: 'room rate', tries: mults.map((m) => (x) => { if (x.kind === 'hotel') x.cfg.rate = Math.max(60, Math.round(x.cfg.rate * m)); }) });
    out.push({ field: 'people', label: 'staff', tries: staffTries(u.staff.n) });
    out.push({ field: 'people', label: 'wages', tries: wages });
  } else if (u.kind === 'taxi') {
    out.push({ field: 'numbers', label: 'fare', tries: mults.map((m) => (x) => { if (x.kind === 'taxi') x.cfg.fare = clamp(step(x.cfg.fare * m, 0.01), 0.6, 1.8); }) });
    out.push({ field: 'people', label: 'driver share', tries: [-0.04, -0.02, 0.02, 0.04].map((d) => (x) => { if (x.kind === 'taxi') x.cfg.split = clamp(step(x.cfg.split + d, 0.01), 0.28, 0.6); }) });
    out.push({ field: 'people', label: 'crew', tries: staffTries(u.staff.n) });
    out.push({ field: 'people', label: 'wages', tries: wages });
    out.push({ field: 'product', label: 'area', tries: FOCUS.map((f) => (x: Unit) => { if (x.kind === 'taxi') x.cfg.focus = f.id; }) });
  } else {
    out.push({
      field: 'numbers', label: 'fares',
      tries: mults.map((m) => (x) => {
        if (x.kind === 'airline') for (const id in x.cfg.routes) x.cfg.routes[id].fare = clamp(step(x.cfg.routes[id].fare * m, 0.01), 0.5, 1.8);
      }),
    });
    out.push({ field: 'people', label: 'ground crew', tries: staffTries(u.staff.n) });
    out.push({ field: 'people', label: 'wages', tries: wages });
    out.push({ field: 'product', label: 'cabin', tries: CABINS.map((_, i) => (x: Unit) => { if (x.kind === 'airline') x.cfg.cabin = i as 0 | 1 | 2; }) });
    out.push({ field: 'product', label: 'lounge', tries: [0, 1, 2, 3].map((i) => (x: Unit) => { if (x.kind === 'airline') x.cfg.lounge = i; }) });
  }
  out.push({ field: 'promo', label: 'promotion', tries: lvl });
  return out;
}

const LEAN: Record<Stance, number> = { growth: 0.12, balanced: 0.035, profit: 0 };
/**
 * Turn the knobs one after another and keep what helps. `sk` 0..10 per field: weak skills misjudge.
 * Returns the labels of what changed.
 */
export function autoUnit(g: Game, co: Company, u: Unit, sk: Skills, stance: Stance, opt: { rounds?: number; fine?: boolean; only?: Field[]; weeks?: number } = {}): string[] {
  const ar = around(g, co, u);
  const weeks = opt.weeks ?? 5;
  const worth = (e: UnitEval) => e.profit + LEAN[stance] * e.rev;
  let base = settled(g, co, u, weeks, ar);
  let best = worth(base);
  const changed = new Set<string>();
  for (let r = 0; r < (opt.rounds ?? 1); r++) {
    const before = best;
    for (const d of dials(co, u, opt.fine)) {
      if (opt.only && !opt.only.includes(d.field)) continue;
      const blur = ((10 - sk[d.field]) / 10) * 0.035;
      let win: Unit | null = null;
      let winE: UnitEval | null = null;
      let winScore = best + Math.abs(base.rev) * 0.003;
      for (const t of d.tries) {
        const c = cloneUnit(u);
        t(c);
        const e = settled(g, co, c, weeks, ar);
        const s = worth(e) + (blur ? gauss(g) * blur * Math.max(2000, base.rev) : 0);
        if (s > winScore) [winScore, win, winE] = [s, c, e];
      }
      if (win && winE) {
        u.cfg = win.cfg as never;
        u.staff = { ...u.staff, n: win.staff.n, wage: win.staff.wage };
        u.promo = win.promo;
        base = winE;
        best = worth(winE);
        changed.add(d.label);
      }
    }
    if (best - before < Math.abs(base.rev) * 0.004) break;
  }
  return [...changed];
}

// ---------- airline network ----------
export const freshRoute = (g: Game, t: string, n: number) => ({ t, n, fare: 1, since: g.week, aw: 0.4, pax: 0, lf: 0, rev: 0, profit: 0 });
export const flightsOf = (u: UnitOf<'airline'>) => Object.values(u.cfg.routes).reduce((t, r) => t + r.n, 0);
/** Free flying hours of a type. */
export function freeHours(co: Company, u: UnitOf<'airline'>, type: string): number {
  const h = airHours(co, u.cfg)[type];
  return h ? h[1] - h[0] : 0;
}
export interface RouteIdea {
  city: string;
  t: string;
  n: number;
  fare: number;
  /** extra weekly profit for the airline */
  gain: number;
}
const STEPS = [2, 3, 5, 7, 9, 12, 15, 19, 24, 30, 37];
const FARES = [0.68, 0.78, 0.89, 1.01, 1.15, 1.31];
/** What a route adds, with its share of gates, ground crew and sales costs. */
const worthOfLeg = (x: AirCtx, id: string, t: string, n: number, fare: number, aw: number) => {
  const l = leg(x, id, t, n, fare, aw);
  return l.rev * (1 - AIR_SALES) - l.cost - n * (GATE_RENT / GATE_FLIGHTS + 0.16 * PAY.airline) - (2 * l.pax * PAY.airline) / 1100;
};
const bestFare = (x: AirCtx, id: string, t: string, n: number, aw: number, fares = FARES): [number, number] => {
  let w = -1e12;
  let f = 1;
  for (const k of fares) {
    const p = worthOfLeg(x, id, t, n, k, aw);
    if (p > w) [w, f] = [p, k];
  }
  return [w, f];
};
/** Good cities for the free hours of one type, best first. */
export function bestRoutes(g: Game, co: Company, u: UnitOf<'airline'>, type: string, k = 3, hours = freeHours(co, u, type)): RouteIdea[] {
  const x = airCtx(g, co, u, around(g, co, u));
  const out: RouteIdea[] = [];
  for (const c of CITIES) {
    if (u.cfg.routes[c.id] || !reaches(type, c.id)) continue;
    const most = Math.floor(hours / rotation(co, type, c.id));
    let best: RouteIdea | null = null;
    for (const n of new Set([...STEPS.filter((v) => v < most), Math.min(most, 37)])) {
      if (n < 1) continue;
      const [gain, fare] = bestFare(x, c.id, type, n, 0.8);
      if (!best || gain > best.gain) best = { city: c.id, t: type, n, fare, gain };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.gain - a.gain).slice(0, k);
}
export interface Network {
  routes: Record<string, { t: string; n: number; fare: number }>;
  /** weekly profit before leases and fixed costs */
  profit: number;
}
/** One city with one type of aircraft: hours for a return flight, and profit and fare for every number of flights in STEPS. */
interface Option {
  id: string;
  t: string;
  rot: number;
  p: number[];
  f: number[];
}
type Picks = Record<string, { row: Option; i: number }>;
/**
 * Which type flies where, and how often. An hour in the air gets a price for every type, just high enough that nobody
 * flies more hours than there are. So a big jet leaves the short hops to the small aircraft that can do nothing else.
 */
function assign(options: Option[], free: Record<string, number>): Picks {
  const price: Record<string, number> = Object.fromEntries(Object.keys(free).map((t) => [t, 0]));
  const cities = [...new Set(options.map((o) => o.id))].map((id) => options.filter((o) => o.id === id));
  const pick = () => {
    const at: Picks = {};
    for (const list of cities) {
      let top = 0;
      for (const row of list) {
        for (let i = 0; i < STEPS.length; i++) {
          const v = row.p[i] - price[row.t] * row.rot * STEPS[i];
          if (v > top) {
            top = v;
            at[row.id] = { row, i };
          }
        }
      }
    }
    return at;
  };
  const used = (at: Picks, t: string) => Object.values(at).reduce((n, x) => n + (x.row.t === t ? STEPS[x.i] * x.row.rot : 0), 0);
  for (let round = 0; round < 3; round++) {
    for (const t in free) {
      let [lo, hi] = [0, 5e4];
      for (let k = 0; k < 13; k++) {
        price[t] = (lo + hi) / 2;
        if (used(pick(), t) > free[t]) lo = price[t];
        else hi = price[t];
      }
      price[t] = hi;
    }
  }
  const at = pick();
  // prices that moved last can leave a type a little short: then the flights go that earn least for their hours
  for (const t in free) {
    while (used(at, t) > free[t]) {
      const mine = Object.values(at).filter((x) => x.row.t === t);
      const rate = (x: Picks[string]) => (x.row.p[x.i] - (x.i ? x.row.p[x.i - 1] : 0)) / ((STEPS[x.i] - (x.i ? STEPS[x.i - 1] : 0)) * x.row.rot);
      const last = mine.reduce((a, x) => (rate(x) < rate(a) ? x : a));
      if (last.i) last.i--;
      else delete at[last.row.id];
    }
  }
  return at;
}
/** Where the airlines of others like to fly: one stays near, one follows the sun, one crosses oceans. That leaves gaps on the map for you. */
export const TURF: Record<'classic' | 'cheap' | 'premium', (id: string) => boolean> = {
  classic: (id) => KM[id] < 2300,
  cheap: (id) => CITY[id].biz < 0.4,
  premium: (id) => KM[id] > 3200,
};
/** Spread the flying hours of a fleet over the map. */
export function network(g: Game, co: Company, u: UnitOf<'airline'>, fleet: { t: string; cond: number }[], skill = 10): Network {
  const x = airCtx(g, co, u, around(g, co, u));
  const free: Record<string, number> = {};
  // planners leave some air, because aircraft get older and slower to turn around
  for (const p of fleet) free[p.t] = (free[p.t] ?? 0) + HOURSWK[p.t] * (0.86 + 0.14 * Math.min(0.72, p.cond));
  const blur = ((10 - skill) / 10) * 0.22;
  // profit of every sensible timetable, once
  const table: Option[] = [];
  for (const t in free) {
    for (const c of CITIES) {
      if (!reaches(t, c.id) || (co.ai && !TURF[co.ai.style](c.id))) continue;
      const had = u.cfg.routes[c.id];
      const k = (blur ? 1 + gauss(g) * blur : 1) * (had?.t === t ? 1.08 : 1);
      const p: number[] = [];
      const f: number[] = [];
      for (const n of STEPS) {
        const [w, fare] = bestFare(x, c.id, t, n, Math.max(0.78, had?.aw ?? 0));
        p.push(w > 0 ? w * k : w);
        f.push(fare);
      }
      if (Math.max(...p) > 1200) table.push({ id: c.id, t, rot: rotation(co, t, c.id), p, f });
    }
  }
  const at = assign(table, free);
  for (const id in at) free[at[id].row.t] -= STEPS[at[id].i] * at[id].row.rot;
  // hours that are left go to the next step that earns most for them
  for (let guard = 0; guard < 200; guard++) {
    let win: { row: Option; i: number; rate: number } | null = null;
    for (const row of table) {
      const now = at[row.id];
      if (now && now.row !== row) continue;
      const i0 = now ? now.i : -1;
      const p0 = now ? row.p[i0] : 0;
      const n0 = now ? STEPS[i0] : 0;
      for (let i = i0 + 1; i < STEPS.length; i++) {
        const h = (STEPS[i] - n0) * row.rot;
        if (h > free[row.t]) break;
        const rate = (row.p[i] - p0) / h;
        if (rate > 0 && row.p[i] - p0 > 400 && (!win || rate > win.rate)) win = { row, i, rate };
      }
    }
    if (!win) break;
    const now = at[win.row.id];
    free[win.row.t] -= (STEPS[win.i] - (now ? STEPS[now.i] : 0)) * win.row.rot;
    at[win.row.id] = { row: win.row, i: win.i };
  }
  const routes: Network['routes'] = {};
  let profit = 0;
  for (const id in at) {
    const { row, i } = at[id];
    const f0 = row.f[i];
    const [w, fare] = bestFare(x, id, row.t, STEPS[i], 0.8, [f0 * 0.94, f0, f0 * 1.06]);
    routes[id] = { t: row.t, n: STEPS[i], fare: Math.round(fare * 100) / 100 };
    profit += w;
  }
  return { routes, profit };
}
/** Put a plan into practice: timetable, gates and ground crew. */
export function fly(g: Game, u: UnitOf<'airline'>, plan: Network['routes']) {
  const was = u.cfg.routes;
  u.cfg.routes = Object.fromEntries(Object.entries(plan).map(([id, p]) => [id, { ...(was[id] ?? freshRoute(g, p.t, p.n)), ...p }]));
  const f = flightsOf(u);
  u.cfg.gates = Math.max(1, Math.ceil(f / GATE_FLIGHTS));
  u.staff.n = Math.max(4, Math.round(airNeed(f, Object.entries(plan).reduce((t, [, p]) => t + 2 * p.n * PLANE[p.t].seats * 0.78, 0))));
}
/** Rework the whole timetable when that is clearly better than the current one. */
export function replan(g: Game, co: Company, u: UnitOf<'airline'>, skill: number): boolean {
  const n = network(g, co, u, u.cfg.planes, skill);
  const t = cloneUnit(u);
  fly(g, t, n.routes);
  const ar = around(g, co, u);
  const now = settled(g, co, u, 4, ar);
  if (settled(g, co, t, 4, ar).profit < now.profit + Math.abs(now.rev) * 0.012) return false;
  u.cfg.routes = t.cfg.routes;
  u.cfg.gates = t.cfg.gates;
  u.staff.n = t.staff.n;
  return true;
}

// ---------- sensible starting points ----------
export function usualRate(u: UnitOf<'hotel'>) {
  return Math.round(hotelRef(u) / 5) * 5;
}
/** The team a place opens with. A café gets as many hands as the guests of a normal week there will need. */
export function startStaff(g: Game, co: Company, u: Unit): number {
  if (u.kind === 'coffee') {
    const plenty = 7;
    const e = settled(g, co, { ...u, build: 0, staff: { ...u.staff, n: plenty } });
    return clamp(Math.round((plenty * e.util) / 0.92), HOURS[u.cfg.hours].min, 9);
  }
  if (u.kind === 'hotel') return Math.max(3, Math.round(hotelNeed(co, u)));
  if (u.kind === 'taxi') return Math.max(1, Math.round(crewNeed(u)));
  return Math.max(4, Math.round(airNeed(flightsOf(u), flightsOf(u) * 200)));
}
export function amenPick(cfg: HotelCfg): string[] {
  const n = amenSlots(cfg.rooms);
  return AMENITIES.filter((a) => a.star <= cfg.star && !a.lab).slice(0, Math.min(n, Math.ceil(STARS[cfg.star].pts / 0.75))).map((a) => a.id);
}
