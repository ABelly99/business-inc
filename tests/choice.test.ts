/** No option may be dead weight: each has places or moments in which a very good hand takes it. */
import { describe, expect, it } from 'vitest';
import { AREAS, SITES } from '../src/city/grid';
import { airCtx, AIR_SALES, around, cloneUnit, evalUnit, GATE_FLIGHTS, GATE_RENT, HOURSWK, leg, PAY, reaches, rotation, settled } from '../src/sim/eval';
import { AMENITIES, BEANS, CABINS, CARS, CITIES, FOCUS, HOURS, LABS, PLANE, PLANES, PRODUCTS, PROMOS, STARS, STYLES } from '../src/sim/data/offers';
import { fly, network } from '../src/sim/auto';
import { draft, trim } from '../src/sim/delegate';
import { newGame } from '../src/sim/game';
import { addCompany, newCompany } from '../src/sim/make';
import type { Company, Game, Industry, Unit } from '../src/sim/types';
import { bestHand } from './hand';

const SPOT = { coffee: 'shop', hotel: 'lot', taxi: 'garage', airline: 'airport' } as const;
/** An ordinary spring week, and a company that people know a little. */
function world(kind: Industry, brand: number, week = 15): { g: Game; c: Company } {
  const g = newGame({ name: 'Tester', face: 1, start: 'barista', seed: 11 });
  g.week = 52 + week;
  g.weather = 'cloud';
  const c = newCompany({ id: 'probe', name: 'Probe', sector: kind, color: 0, glyph: 'star', tick: 'PRB' }, 0, 1, { you: 1 });
  c.brand = brand;
  c.books.cash = 1e9;
  addCompany(g, c);
  return { g, c };
}
/** The best plans for some addresses in every neighbourhood. */
function plans(kind: Exclude<Industry, 'airline'>, brand: number, each: number, purse?: number): Unit[] {
  const { g, c } = world(kind, brand);
  const seen: Record<string, number> = {};
  return SITES.filter((s) => s.kind === SPOT[kind]).filter((s) => {
    seen[s.area] = (seen[s.area] ?? 0) + 1;
    return seen[s.area] <= each;
  }).map((s) => {
    const u = draft(g, c, s.id, kind, 'classic');
    u.rent = s.price;
    const x = purse ? trim(g, c, u, purse) : u;
    x.build = 0;
    x.hist = [{ r: 0, p: 0, v: 0 }];
    return bestHand(g, c, x, 3, purse).u;
  });
}
/** Options that no plan uses. */
const never = (all: readonly (string | number)[], used: (string | number)[]) => all.filter((x) => !used.includes(x));
const promos = (us: Unit[]) => us.flatMap((u) => Object.keys(u.promo).filter((k) => (u.promo[k] ?? 0) > 0));

describe('every option is the best one somewhere', { timeout: 150_000 }, () => {
  it('in cafés', () => {
    const us = [...plans('coffee', 0.45, 1), ...plans('coffee', 0.08, 1, 150e3)].flatMap((u) => (u.kind === 'coffee' ? [u] : []));
    expect(never(STYLES.map((s) => s.id), us.map((u) => u.cfg.style))).toEqual([]);
    expect(never(BEANS.map((_, i) => i), us.map((u) => u.cfg.beans))).toEqual([]);
    expect(never(HOURS.map((_, i) => i), us.map((u) => u.cfg.hours))).toEqual([]);
    // nobody keeps the cheapest machine for long, but it is a start
    expect(never([2, 3, 4], us.map((u) => u.cfg.equip))).toEqual([]);
    expect(never(PRODUCTS.filter((p) => !p.lab).map((p) => p.id), us.flatMap((u) => u.cfg.menu))).toEqual([]);
    expect(never(PROMOS.coffee.map((p) => p.id), promos(us))).toEqual([]);
  });
  it('in hotels', () => {
    const us = [...plans('hotel', 0.4, 1), ...plans('hotel', 0.1, 1, 1.4e6)].flatMap((u) => (u.kind === 'hotel' ? [u] : []));
    expect(never(Object.keys(STARS).map(Number).filter((n) => STARS[n]), us.map((u) => u.cfg.star))).toEqual([]);
    expect(never(AMENITIES.filter((a) => !a.lab).map((a) => a.id), us.flatMap((u) => u.cfg.amen))).toEqual([]);
    expect(never(PROMOS.hotel.map((p) => p.id), promos(us))).toEqual([]);
  });
  it('in cab depots', () => {
    const us = [...plans('taxi', 0.4, 1), ...plans('taxi', 0.1, 1, 300e3)].flatMap((u) => (u.kind === 'taxi' ? [u] : []));
    expect(never(CARS.filter((m) => !m.lab).map((m) => m.id), us.flatMap((u) => Object.keys(u.cfg.fleet).filter((k) => u.kind === 'taxi' && u.cfg.fleet[k] > 0)))).toEqual([]);
    expect(never(FOCUS.map((f) => f.id), us.map((u) => u.cfg.focus))).toEqual([]);
    expect(never(PROMOS.taxi.map((p) => p.id), promos(us))).toEqual([]);
  });
  it('for every destination and aircraft of an airline', () => {
    const types = new Set<string>();
    const good = new Set<string>();
    for (const week of [3, 15, 28]) {
      const { g, c } = world('airline', 0.35, week);
      const best: Record<string, { v: number; t: string }> = {};
      for (const cab of CABINS.map((_, i) => i)) {
        const u = draft(g, c, SITES.find((s) => s.kind === 'airport')!.id, 'airline', 'classic');
        if (u.kind !== 'airline') continue;
        u.cfg.cabin = cab as 0;
        u.cfg.lounge = [0, 1, 3][cab];
        u.staff.wage = cab ? 1.2 : 1;
        for (let i = 0; i < 14; i++) u.r4 = [...evalUnit(g, c, u).aim];
        const x = airCtx(g, c, u, around(g, c, u));
        for (const city of CITIES) for (const p of PLANES) if (reaches(p.id, city.id)) for (const n of [2, 3, 5, 7, 9, 12, 15, 19, 24, 30]) for (const f of [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.35]) {
          const l = leg(x, city.id, p.id, n, f, 0.85);
          const lease = (n * rotation(c, p.id, city.id) * PLANE[p.id].lease) / (HOURSWK[p.id] * 0.96);
          const v = l.rev * (1 - AIR_SALES) - l.cost - lease - n * (GATE_RENT / GATE_FLIGHTS + 0.16 * PAY.airline) - (2 * l.pax * PAY.airline) / 1100;
          if (v > (best[city.id]?.v ?? 0)) best[city.id] = { v, t: p.id };
        }
      }
      for (const id in best) {
        good.add(id);
        types.add(best[id].t);
      }
    }
    expect(never(CITIES.map((x) => x.id), [...good])).toEqual([]);
    expect(never(PLANES.map((x) => x.id), [...types])).toEqual([]);
  });
  it('for the cabin and the lounge, which depend on the fleet', () => {
    const cabins = new Set<number>();
    const lounges = new Set<number>();
    for (const brand of [0.1, 0.5]) for (const fleet of ['pp', 'jj', 'l', 'll', 'pl', 'llll', 'wwww', 'pppjjlww']) {
      const { g, c } = world('airline', brand);
      const u = draft(g, c, SITES.find((s) => s.kind === 'airport')!.id, 'airline', 'classic');
      if (u.kind !== 'airline') continue;
      u.build = 0;
      u.cfg.planes = [...fleet].map((k, i) => ({ id: `a${i}`, t: ({ p: 'prop', j: 'jet', l: 'long', w: 'wide' } as Record<string, string>)[k], own: false, cond: 0.85 }));
      let best = { v: Number.NEGATIVE_INFINITY, cab: 0, lo: 0 };
      for (const cab of [0, 1, 2] as const) for (const lo of [0, 1, 2, 3]) {
        const t = cloneUnit(u) as typeof u;
        t.cfg.cabin = cab;
        t.cfg.lounge = lo;
        const ar = around(g, c, t);
        fly(g, t, network(g, c, t, t.cfg.planes, 10).routes);
        const v = settled(g, c, t, 6, ar).profit;
        if (v > best.v) best = { v, cab, lo };
      }
      cabins.add(best.cab);
      lounges.add(best.lo);
    }
    expect(never([0, 1, 2], [...cabins])).toEqual([]);
    expect(never([0, 1, 2, 3], [...lounges])).toEqual([]);
  });
  it('among the research projects', () => {
    for (const kind of ['coffee', 'hotel', 'taxi'] as const) {
      const { g, c } = world(kind, 0.4);
      const spots = SITES.filter((s) => s.kind === SPOT[kind]);
      // a good plan in each of some very different streets
      const some = Object.values(Object.fromEntries(spots.map((s) => [s.area, s]))).filter((_, i) => i % 2 === 0).slice(0, 6);
      const us = some.map((s) => {
        const u = draft(g, c, s.id, kind, 'classic');
        u.rent = s.price;
        u.build = 0;
        u.hist = [{ r: 0, p: 0, v: 0 }];
        return bestHand(g, c, u, 3, undefined, 9).u;
      });
      const idle: string[] = [];
      for (const l of LABS.filter((x) => x.ind === kind)) {
        let more = 0;
        for (const u of us) {
          const before = settled(g, c, u, 6).profit;
          c.hq.done = [l.id];
          more += Math.max(0, bestHand(g, c, u, 3, undefined, 5).profit - before);
          c.hq.done = [];
        }
        // six places should earn it back within three years
        if (more * 156 < l.cost) idle.push(l.id);
      }
      expect(idle, kind).toEqual([]);
    }
  });
  it('and every neighbourhood has a good café in it', () => {
    const { g, c } = world('coffee', 0.3);
    const poor: string[] = [];
    for (const id of Object.keys(AREAS) as (keyof typeof AREAS)[]) {
      const spots = SITES.filter((s) => s.kind === 'shop' && s.area === id);
      if (!spots.length) continue;
      const pay = spots.slice(0, 2).map((s) => {
        const u = draft(g, c, s.id, 'coffee', 'classic');
        u.rent = s.price;
        u.build = 0;
        u.hist = [{ r: 0, p: 0, v: 0 }];
        const b = bestHand(g, c, u, 3, undefined, 9).u;
        return settled(g, c, cloneUnit(b), 8).profit;
      });
      if (Math.max(...pay) < 800) poor.push(`${AREAS[id].name} ${Math.round(Math.max(...pay))}`);
    }
    expect(poor).toEqual([]);
  });
});
