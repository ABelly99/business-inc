import { describe, expect, it } from 'vitest';
import { found, openLocation, rentFor } from '../src/sim/actions';
import { draft, freeSites } from '../src/sim/delegate';
import { newGame } from '../src/sim/game';
import { GOALS } from '../src/sim/goals';
import { YOU } from '../src/sim/own';
import { pack, unpack } from '../src/sim/save';
import type { Game, VowKind } from '../src/sim/types';
import { worth } from '../src/sim/wealth';
import { nextWeek } from '../src/sim/week';
import { justKept, offers, picture, pledge, tidy, VOW_WEEKS, vowAt, vowNow, VOWS, vowText } from '../src/sim/year';

/** Four cafés from the first week on, and nobody who does anything else. */
function career(seed: number, weeks: number): Game {
  const g = newGame({ name: 'Pupil', face: 1, start: 'heir', seed });
  const c = found(g, YOU, { name: 'First Cup', color: 0x224466, glyph: 'coffee' }, 'coffee', 2e6);
  if (typeof c === 'string') throw new Error(c);
  for (const { id } of freeSites(g, 'coffee').slice(0, 4)) {
    const u = draft(g, c, id, 'coffee', 'classic');
    u.rent = rentFor(g, id);
    expect(openLocation(g, c, u)).toBeNull();
  }
  while (g.week < weeks) nextWeek(g);
  return g;
}
const readable = (t: string) => expect(t).not.toMatch(/undefined|NaN|Infinity|null/);

describe('the end of a year', () => {
  const g = career(11, 52);
  const [y] = g.years;
  const c = Object.values(g.cos).find((x) => x.name === 'First Cup')!;
  it('writes down what happened in it', () => {
    expect(g.years.length).toBe(1);
    expect(y.y).toBe(2027);
    expect(y.worth.length).toBe(27);
    expect(y.worth[0]).toBe(6e6);
    expect(y.worth[26] / worth(g)).toBeCloseTo(1, 4);
    expect(y.opened).toBe(4);
    expect(y.goals).toBeGreaterThan(5);
    expect(y.served.coffee).toBeGreaterThan(1000);
    expect(y.served.hotel).toBeUndefined();
    expect(y.earned).toBeCloseTo(c.wkOp.reduce((a, b) => a + b, 0), -1);
  });
  it('knows the best and the worst address', () => {
    expect(y.of).toBe(4);
    const all = c.units.map((u) => Math.round(u.hist.reduce((t, h) => t + h.p, 0))).sort((a, b) => b - a);
    expect(y.places.map((p) => p.profit)).toEqual(all);
  });
  it('offers three promises that are open, readable and different', () => {
    const v = g.vows!;
    expect(v.length).toBe(3);
    expect(new Set(v.map((x) => VOWS[x.k].lane)).size).toBe(3);
    for (const x of v) {
      expect(vowAt(g, x)).toBeLessThan(0.5);
      expect(x.xp).toBeGreaterThan(50);
      readable(`${vowText(x)} ${vowNow(g, x)}`);
    }
    // looking again changes nothing, and neither do the dice
    const dice = g.rng;
    expect(offers(g, y)).toEqual(v);
    expect(g.rng).toBe(dice);
  });
  it('takes them back when nobody chooses', () => {
    const h = unpack(pack(g))!;
    for (let i = 0; i < VOW_WEEKS; i++) nextWeek(h);
    expect(h.vows).not.toBeNull();
    nextWeek(h);
    expect(h.vows).toBeNull();
    expect(h.vow).toBeNull();
  });
});

describe('a promise', () => {
  it('brings its points once, in the week in which it comes true', () => {
    const g = career(12, 52);
    g.vows = [{ k: 'open', from: g.stats.opened, goal: g.stats.opened + 3, xp: 400 }];
    pledge(g, 'rank');
    expect(g.vow).toBeNull();
    pledge(g, 'open');
    expect(g.vow?.k).toBe('open');
    expect(g.vows).toBeNull();
    nextWeek(g);
    expect(g.vow?.kept).toBeUndefined();
    g.stats.opened += 2;
    expect(vowAt(g, g.vow!)).toBeCloseTo(2 / 3);
    expect(vowNow(g, g.vow!)).toBe('2 of 3 opened');
    g.stats.opened++;
    const xp = g.you.xp;
    expect(nextWeek(g).goals).toContain('vow');
    expect(g.you.xp).toBeGreaterThanOrEqual(xp + 400);
    expect(g.vow?.kept).toBe(g.week);
    expect(nextWeek(g).goals).not.toContain('vow');
    while (g.week < 104) nextWeek(g);
    expect(g.years.length).toBe(2);
    expect(g.years[1].vow?.kept).toBe(54);
    expect(g.vow).toBeNull();
    expect(g.vows?.length).toBe(3);
  });
  it('that was not kept stays in the book as far as it came', () => {
    const g = career(13, 52);
    g.vows = [{ k: 'worth', from: worth(g), goal: worth(g) * 50, xp: 400 }];
    pledge(g, 'worth');
    while (g.week < 104) nextWeek(g);
    const v = g.years[1].vow!;
    expect(v.kept).toBeUndefined();
    expect(v.got).toBeCloseTo(worth(g), 0);
    // later changes do not touch it
    const was = vowNow(g, v);
    g.you.cash += 5e6;
    expect(vowNow(g, v)).toBe(was);
  });
  it('is cheered in the week it comes true, also in the last week of a year', () => {
    for (const week of [60, 104]) {
      const g = career(17, 52);
      g.vows = [{ k: 'worth', from: worth(g), goal: worth(g) * 50, xp: 400 }];
      pledge(g, 'worth');
      while (g.week < week - 1) nextWeek(g);
      expect(justKept(g)).toBeNull();
      Object.assign(g.vow!, { from: 0, goal: 1 });
      nextWeek(g);
      expect(justKept(g)?.k).toBe('worth');
      expect(g.years.length).toBe(week === 104 ? 2 : 1);
      nextWeek(g);
      expect(justKept(g)).toBeNull();
    }
  });
  it('can go down as well as up', () => {
    const g = career(14, 1);
    const v = { k: 'debt' as const, from: 200e3, goal: 0, xp: 100 };
    g.you.debt = 50e3;
    expect(vowAt(g, v)).toBeCloseTo(0.75);
    g.you.debt = 300e3;
    expect(vowAt(g, v)).toBe(0);
    g.you.debt = 0;
    expect(vowAt(g, v)).toBe(1);
  });
  it('of every kind can be read aloud', () => {
    const g = career(15, 3);
    for (const k of Object.keys(VOWS) as VowKind[]) for (const [from, goal] of [[0.2, 0.4], [3, 4], [12, 24], [2, 1], [4e5, 9e6]]) {
      const t = `I will ${VOWS[k].text(goal, Math.abs(goal - from))}. ${VOWS[k].so(from, { k, from, goal, xp: 1 }, g)}`;
      readable(t);
      expect(t).toMatch(/^I will [a-z]/);
    }
  });
});

it('sums are easy to remember', () => {
  expect([1234, 48e3, 7.7e6, 9.6e6, 1.31e8].map(tidy)).toEqual([1200, 50e3, 8e6, 10e6, 1.2e8]);
});

it('a career from before there were years goes on', () => {
  const g = career(16, 40) as Partial<Game> & Game;
  for (const k of ['years', 'since', 'vow', 'vows'] as const) delete (g as Partial<Game>)[k];
  g.v = 1;
  const h = unpack(pack(g))!;
  expect(h.v).toBe(2);
  expect(h.years).toEqual([]);
  expect(h.since.w).toBe(40);
  while (h.week < 52) nextWeek(h);
  // twelve weeks of the first year are left
  expect(h.years[0].worth.length).toBe(13);
  expect(h.years[0].opened).toBe(0);
  expect(h.goals.length).toBeLessThan(GOALS.length);
});

it('large numbers become pictures, small ones stay quiet', () => {
  expect(picture('coffee', 441189, 2027)).toBe('In one line they would stand all the way to Philadelphia.');
  expect(picture('hotel', 15498, 2030)).toBe('One guest alone would have stayed for 42 years.');
  expect(picture('hotel', 49846, 2033)).toBe('One guest alone would have had to check in in 1896.');
  expect(picture('taxi', 126342, 2028)).toBe('Together 13 times round the world.');
  expect(picture('airline', 519667, 2033)).toBe('They would fill a stadium 10 times.');
  for (const k of ['coffee', 'hotel', 'taxi', 'airline'] as const) {
    expect(picture(k, 12, 2027)).toBe('');
    for (let n = 1; n < 1e8; n *= 3) readable(picture(k, n, 2030));
  }
});
