/** Decisions that managers, executives and rivals make. They use the same forecasts that the player sees. */
import { SITE } from '../city/grid';
import { AMENITIES, CABINS, CITIES, FOCUS, PRODUCTS, PROMOS, STARS } from './data/offers';
import {
  airHours, airNeed, amenSlots, around, cloneUnit, crewNeed, GATE_FLIGHTS, has, hotelNeed, hotelRef, menuSlots, reaches, rotation, settled,
} from './eval';
import type { Around } from './eval';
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
    out.push({ field: 'numbers', label: 'price', tries: mults.map((m) => (x) => x.kind === 'coffee' && (x.cfg.price = clamp(step(x.cfg.price * m, 0.01), 0.6, 1.9))) });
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
          if (x.kind === 'coffee' && x.cfg.menu.length > 3) x.cfg.menu = x.cfg.menu.filter((m) => m !== id);
        }),
        ...(u.cfg.menu.length >= slots ? u.cfg.menu.flatMap((id) => can.filter((p) => !u.cfg.menu.includes(p.id)).map((p) => (x: Unit) => {
          if (x.kind === 'coffee') x.cfg.menu = x.cfg.menu.map((m) => (m === id ? p.id : m));
        })) : []),
      ],
    });
    out.push({ field: 'product', label: 'beans', tries: ([0, 1, 2] as const).map((b) => (x) => x.kind === 'coffee' && (x.cfg.beans = b)) });
    out.push({ field: 'people', label: 'wages', tries: wages });
    out.push({ field: 'numbers', label: 'opening hours', tries: ([0, 1, 2] as const).map((b) => (x) => x.kind === 'coffee' && (x.cfg.hours = b)) });
  } else if (u.kind === 'hotel') {
    out.push({ field: 'numbers', label: 'room rate', tries: mults.map((m) => (x) => x.kind === 'hotel' && (x.cfg.rate = Math.max(60, Math.round(x.cfg.rate * m)))) });
    out.push({ field: 'people', label: 'staff', tries: staffTries(u.staff.n) });
    out.push({ field: 'people', label: 'wages', tries: wages });
  } else if (u.kind === 'taxi') {
    out.push({ field: 'numbers', label: 'fare', tries: mults.map((m) => (x) => x.kind === 'taxi' && (x.cfg.fare = clamp(step(x.cfg.fare * m, 0.01), 0.6, 1.8))) });
    out.push({ field: 'people', label: 'driver share', tries: [-0.04, -0.02, 0.02, 0.04].map((d) => (x) => x.kind === 'taxi' && (x.cfg.split = clamp(step(x.cfg.split + d, 0.01), 0.28, 0.6))) });
    out.push({ field: 'people', label: 'crew', tries: staffTries(u.staff.n) });
    out.push({ field: 'people', label: 'wages', tries: wages });
    out.push({ field: 'product', label: 'area', tries: FOCUS.map((f) => (x: Unit) => x.kind === 'taxi' && (x.cfg.focus = f.id)) });
  } else {
    const h = airHours(co, u.cfg);
    for (const id in u.cfg.routes) {
      const r = u.cfg.routes[id];
      const spare = h[r.t][1] - h[r.t][0] + r.n * rotation(co, r.t, id);
      const most = Math.max(1, Math.floor(spare / rotation(co, r.t, id)));
      out.push({
        field: 'product', label: 'timetable',
        tries: [...new Set([r.n - 1, r.n - 2, r.n + 1, r.n + 2, Math.round(r.n * 0.75), Math.round(r.n * 1.35), most])].filter((n) => n >= 1 && n <= most && n !== r.n).map((n) => (x: Unit) => x.kind === 'airline' && (x.cfg.routes[id].n = n)),
      });
      out.push({ field: 'numbers', label: `fares`, tries: mults.map((m) => (x) => x.kind === 'airline' && (x.cfg.routes[id].fare = clamp(step(x.cfg.routes[id].fare * m, 0.01), 0.5, 2.2))) });
    }
    out.push({ field: 'people', label: 'ground crew', tries: staffTries(u.staff.n) });
    out.push({ field: 'people', label: 'wages', tries: wages });
    out.push({ field: 'product', label: 'cabin', tries: CABINS.map((_, i) => (x: Unit) => x.kind === 'airline' && (x.cfg.cabin = i as 0 | 1 | 2)) });
    out.push({ field: 'product', label: 'lounge', tries: [0, 1, 2, 3].map((i) => (x: Unit) => x.kind === 'airline' && (x.cfg.lounge = i)) });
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
/** The best timetable and fare for a new city with the free hours of a type. */
export function routeIdea(g: Game, co: Company, u: UnitOf<'airline'>, type: string, city: string, hours: number, ar?: Around, now?: number): RouteIdea | null {
  const rot = rotation(co, type, city);
  const most = Math.floor(hours / rot);
  if (!reaches(type, city) || most < 1) return null;
  const a = ar ?? around(g, co, u);
  const was = now ?? settled(g, co, u, 5, a).profit;
  let best: RouteIdea | null = null;
  const seen = new Set<number>();
  for (const part of [0.2, 0.4, 0.6, 0.8, 1]) {
    const n = Math.max(1, Math.round(most * part));
    if (seen.has(n)) continue;
    seen.add(n);
    for (const fare of [0.9, 1.05, 1.2]) {
      const c = cloneUnit(u);
      c.cfg.routes[city] = { ...freshRoute(g, type, n), fare };
      c.staff.n = Math.max(c.staff.n, Math.round(airNeed(flightsOf(c), flightsOf(c) * 200)));
      c.cfg.gates = Math.max(c.cfg.gates, Math.ceil(flightsOf(c) / GATE_FLIGHTS));
      const gain = settled(g, co, c, 5, a).profit - was;
      if (!best || gain > best.gain) best = { city, t: type, n, fare, gain };
    }
  }
  return best;
}
export function bestRoutes(g: Game, co: Company, u: UnitOf<'airline'>, type: string, k = 3, hours = freeHours(co, u, type)): RouteIdea[] {
  const a = around(g, co, u);
  const was = settled(g, co, u, 5, a).profit;
  return CITIES.filter((c) => !u.cfg.routes[c.id])
    .map((c) => routeIdea(g, co, u, type, c.id, hours, a, was))
    .filter((x): x is RouteIdea => !!x)
    .sort((x, y) => y.gain - x.gain)
    .slice(0, k);
}
/** Fill free aircraft hours with the most profitable cities. */
export function fillHours(g: Game, co: Company, u: UnitOf<'airline'>, tries = 3) {
  for (let i = 0; i < tries; i++) {
    let win: RouteIdea | null = null;
    for (const t of new Set(u.cfg.planes.map((p) => p.t))) {
      const idea = bestRoutes(g, co, u, t, 1)[0];
      if (idea && idea.gain > 1500 && (!win || idea.gain > win.gain)) win = idea;
    }
    if (!win) break;
    u.cfg.routes[win.city] = { ...freshRoute(g, win.t, win.n), fare: win.fare };
    u.cfg.gates = Math.max(u.cfg.gates, Math.ceil(flightsOf(u) / GATE_FLIGHTS));
    u.staff.n = Math.max(u.staff.n, Math.round(airNeed(flightsOf(u), flightsOf(u) * 200)));
  }
}

// ---------- sensible starting points ----------
export function usualRate(u: UnitOf<'hotel'>) {
  return Math.round(hotelRef(u) / 5) * 5;
}
export function startStaff(co: Company, u: Unit): number {
  if (u.kind === 'coffee') return Math.max([2, 3, 4][u.cfg.hours], Math.round(3 + SITE[u.site].traffic * 3));
  if (u.kind === 'hotel') return Math.max(3, Math.round(hotelNeed(co, u)));
  if (u.kind === 'taxi') return Math.max(1, Math.round(crewNeed(u)));
  return Math.max(4, Math.round(airNeed(flightsOf(u), flightsOf(u) * 200)));
}
export function amenPick(cfg: HotelCfg, area: string): string[] {
  const n = amenSlots(cfg.rooms);
  void area;
  return AMENITIES.filter((a) => a.star <= cfg.star && !a.lab).slice(0, Math.min(n, Math.ceil(STARS[cfg.star].pts / 0.75))).map((a) => a.id);
}
