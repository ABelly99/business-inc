import { beforeEach, describe, expect, it } from 'vitest';
import { addRooms, buyCars, buyMachine, carCost, found, machineCost, openLocation, remodel, remodelCost, rentFor, restar, roomCost } from '../src/sim/actions';
import { draft, freeSites, invest } from '../src/sim/delegate';
import { settled } from '../src/sim/eval';
import { gain, worth } from '../src/sim/forecast';
import { newGame } from '../src/sim/game';
import { YOU } from '../src/sim/own';
import { payback } from '../src/sim/say';
import type { Company, Game, Industry, UnitOf } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';
import { audit } from './helpers';

let g: Game;
const place = <K extends Industry>(kind: K, cash: number, nth = 0): { c: Company; u: UnitOf<K> } => {
  g.you.cash += cash;
  const c = found(g, YOU, { name: `Test ${kind} ${Object.keys(g.cos).length}`, color: 0x224466, glyph: 'coffee' }, kind, cash);
  if (typeof c === 'string') throw new Error(c);
  const site = freeSites(g, kind)[nth].id;
  const u = draft(g, c, site, kind, 'classic');
  u.rent = rentFor(g, site);
  expect(openLocation(g, c, u)).toBeNull();
  while (u.build > 0) nextWeek(g);
  for (let i = 0; i < 4; i++) nextWeek(g);
  return { c, u: u as UnitOf<K> };
};
beforeEach(() => {
  g = newGame({ name: 'Pupil', face: 1, start: 'heir', seed: 21 });
});

describe('what an investment brings', () => {
  it('is only looked at, nothing in the game moves', () => {
    const { c, u } = place('coffee', 9e5);
    const before = JSON.stringify(g);
    gain(g, c, u, (cc, x) => buyMachine(cc, x, 3));
    gain(g, c, u, (cc, x) => remodel(cc, x, 5, 'grand'));
    expect(JSON.stringify(g)).toBe(before);
  });
  it('is what the place earns more once it is done', () => {
    const { c, u } = place('coffee', 9e5);
    const x = gain(g, c, u, (cc, y) => buyMachine(cc, y, 3));
    const was = settled(g, c, u);
    expect(buyMachine(c, u, 3)).toBeNull();
    const is = settled(g, c, u);
    expect(x).toBeCloseTo(is.profit + is.cost.dep - was.profit - was.cost.dep, 3);
  });
  it('is known even when the money is not there yet', () => {
    const { c, u } = place('coffee', 4e5);
    c.books.cash = 100;
    expect(buyMachine(c, u, 4)).toMatch(/cash/);
    expect(gain(g, c, u, (cc, x) => buyMachine(cc, x, 4))).not.toBe(0);
  });
  it('works for hotels and taxis, too', () => {
    const h = place('hotel', 3e7);
    expect(Math.abs(gain(g, h.c, h.u, (cc, x) => restar(cc, x, h.u.cfg.star === 5 ? 4 : 5)))).toBeGreaterThan(1);
    h.u.cfg.rooms -= 10;
    expect(Math.abs(gain(g, h.c, h.u, (cc, x) => addRooms(cc, x, 10)))).toBeGreaterThan(1);
    expect(roomCost(h.u, 10)).toBeGreaterThan(1e5);
    const t = place('taxi', 3e6);
    expect(Math.abs(gain(g, t.c, t.u, (cc, x) => buyCars(g, cc, x, 'hybrid', 1)))).toBeGreaterThan(1);
    expect(carCost(g, t.c, t.u, 'hybrid', 1)).toBeGreaterThan(3e4);
  });
  it('reads like a sentence', () => {
    expect(worth(431, 18e3)).toBe('About $430 more a week, earned back after 40 weeks.');
    expect(worth(1234, 26e4)).toBe('About $1,200 more a week, earned back after 4.1 years.');
    expect(worth(-268, 9e4)).toMatch(/^About \$270 less a week/);
    expect(worth(8, 9e4)).toMatch(/almost nothing/);
    expect(worth(40, 5e6)).toMatch(/grandchildren/);
    expect([3, 1.2, 41, 104, 130].map(payback)).toEqual(['3 weeks', '1 week', '40 weeks', '2 years', '2.5 years']);
  });
});

describe('a café', () => {
  it('pays only for the difference when the interior changes', () => {
    const { u } = place('coffee', 9e5);
    const { level, style } = u.cfg;
    const other = style === 'corner' ? 'loft' : 'corner';
    const full = remodelCost({ ...u, cfg: { ...u.cfg, level: 1 } }, level + 1, style);
    expect(remodelCost(u, level, style)).toBe(0);
    expect(remodelCost(u, level + 1, style)).toBeLessThan(full);
    expect(remodelCost(u, level, other)).toBeLessThan(remodelCost(u, level + 1, style));
    expect(remodelCost(u, level + 2, style)).toBeGreaterThan(remodelCost(u, level + 1, style));
  });
  it('wants a showpiece on one corner and a plain counter on another', () => {
    const back = freeSites(g, 'coffee').map((s) => {
      const c = found(g, YOU, { name: `Corner ${s.id}`, color: 1, glyph: 'coffee' }, 'coffee', 25e3) as Company;
      const u = draft(g, c, s.id, 'coffee', 'classic') as UnitOf<'coffee'>;
      u.rent = rentFor(g, s.id);
      u.build = 0;
      const weeks = (x: number, cost: number) => (x > 0 ? cost / x : 1e4);
      return {
        room: weeks(gain(g, c, u, (cc, y) => remodel(cc, y, 3, u.cfg.style)), remodelCost(u, 3, u.cfg.style)),
        machine: weeks(gain(g, c, u, (cc, y) => buyMachine(cc, y, 3)), machineCost(u, 3)),
      };
    });
    // a nicer room is a good idea somewhere and a bad one elsewhere, and so is the machine
    for (const k of ['room', 'machine'] as const) {
      const v = back.map((x) => x[k]).sort((a, b) => a - b);
      expect(v[1], k).toBeLessThan(110);
      expect(v[v.length - 2], k).toBeGreaterThan(v[1] * 2);
    }
  });
});

describe('people who invest for you', () => {
  it('book what they buy and never pay more than they may', () => {
    const { c, u } = place('coffee', 2e6);
    let n = 0;
    for (let i = 0; i < 8; i++) {
      const cash = c.books.cash;
      const r = invest(g, c, u, 3e5);
      if (!r) break;
      n++;
      expect(r.cost).toBeLessThanOrEqual(3e5);
      expect(cash - c.books.cash).toBeCloseTo(r.cost, 2);
      expect(r.what).toMatch(/^(Bought|Built|Opened) /);
      expect(audit(g)).toBeNull();
    }
    expect(n).toBeLessThan(8);
  });
});
