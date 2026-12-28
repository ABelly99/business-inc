/** Airlines: who flies where, what a ticket should cost, and what one more aircraft brings. */
import { describe, expect, it } from 'vitest';
import { found } from '../src/sim/actions';
import { fly, network, TURF } from '../src/sim/auto';
import { draft, planeGain } from '../src/sim/delegate';
import { around, settled } from '../src/sim/eval';
import { newGame } from '../src/sim/game';
import { live, YOU } from '../src/sim/own';
import type { Company, Game, UnitOf } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';

type Air = UnitOf<'airline'>;
const LETTER: Record<string, string> = { p: 'prop', j: 'jet', l: 'long', w: 'wide' };
/** A new airline at the airport with these aircraft and the best timetable for them. */
function airline(g: Game, fleet: string): { c: Company; u: Air } {
  g.you.cash = 1e9;
  const c = found(g, YOU, { name: `Test ${fleet}`, color: 0x224466, glyph: 'bird' }, 'airline', 5e8);
  if (typeof c === 'string') throw new Error(c);
  const u = draft(g, c, 'jfk', 'airline', 'classic') as Air;
  u.build = 0;
  u.cfg.planes = [...fleet].map((k, i) => ({ id: `a${i}`, t: LETTER[k], own: false, cond: 0.85 }));
  fly(g, u, network(g, c, u, u.cfg.planes, 10).routes);
  return { c, u };
}
const world = (seed: number, weeks = 0) => {
  const g = newGame({ name: 'Pilot', face: 1, start: 'heir', seed });
  for (let i = 0; i < weeks; i++) nextWeek(g);
  return g;
};
/** Profit a week over the year, with a timetable for every season. */
function year(g: Game, c: Company, u: Air): number {
  const all = [3, 16, 29, 42].map((w) => {
    const s = { ...g, week: g.week - (g.week % 52) + w };
    fly(s, u, network(s, c, u, u.cfg.planes, 10).routes);
    return settled(s, c, u, 5, around(s, c, u)).profit;
  });
  return all.reduce((x, y) => x + y, 0) / all.length;
}

describe('an airline', () => {
  it('pays for itself while it is small, in every city and economy', () => {
    for (const seed of [3, 14, 25]) {
      const g = world(seed, 40);
      const { c, u } = airline(g, 'pp');
      expect(year(g, c, u), `career ${seed}`).toBeGreaterThan(8000);
    }
  });
  it('gives every aircraft the cities that suit it, so one more never spoils the others', () => {
    const g = world(5);
    for (const fleet of ['ppp', 'pppjj', 'ppppjjll']) {
      const { c, u } = airline(g, fleet);
      const now = network(g, c, u, u.cfg.planes, 10).profit;
      for (const t of ['prop', 'jet', 'long', 'wide']) expect(network(g, c, u, [...u.cfg.planes, { t, cond: 0.85 }], 10).profit, `${fleet} and one ${t}`).toBeGreaterThan(now * 0.98);
    }
  });
  it('earns its lease with a long jet once people know the name', () => {
    const g = world(5);
    const { c, u } = airline(g, 'ppppp');
    c.brand = 0.4;
    expect(planeGain(g, c, u, 'long')).toBeGreaterThan(0);
  });
  it('asks another fare in every city, and more once people know the name', () => {
    const g = world(8);
    const { c, u } = airline(g, 'pppjjl');
    const fares = () => Object.values(network(g, c, u, u.cfg.planes, 10).routes).map((r) => r.fare);
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    const young = fares();
    expect(Math.max(...young) - Math.min(...young)).toBeGreaterThan(0.1);
    // the usual fare is a sensible start for a newcomer
    expect(Math.abs(mean(young) - 1)).toBeLessThan(0.08);
    c.brand = 0.7;
    expect(mean(fares())).toBeGreaterThan(mean(young) + 0.04);
  });
  it('finds room on the map, because every rival has a taste of its own', () => {
    const g = world(9, 110);
    const rivals = live(g).filter((c) => c.ai && c.sector === 'airline');
    expect(rivals.length).toBeGreaterThan(1);
    for (const c of rivals) for (const u of c.units) if (u.kind === 'airline') for (const id in u.cfg.routes) expect(TURF[c.ai!.style](id), `${c.name} to ${id}`).toBe(true);
  });
});
