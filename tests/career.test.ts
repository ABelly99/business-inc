import { beforeEach, describe, expect, it } from 'vitest';
import { found, openLocation, rentFor } from '../src/sim/actions';
import { draft, freeSites } from '../src/sim/delegate';
import { newGame } from '../src/sim/game';
import { borrow, LOANS, repay } from '../src/sim/bank';
import { aim, checkGoals, choosePerk, GOAL, goalBoard, GOALS, pickAim, streak } from '../src/sim/goals';
import { inject, trade, tradeQuote } from '../src/sim/market';
import { YOU } from '../src/sim/own';
import type { Company, Game } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';

let g: Game;
let c: Company;
const places = (n: number) => {
  for (const { id: site } of freeSites(g, 'coffee').slice(0, n)) {
    const u = draft(g, c, site, 'coffee', 'classic');
    u.rent = rentFor(g, site);
    expect(openLocation(g, c, u)).toBeNull();
  }
  while (c.units.some((u) => u.build > 0)) nextWeek(g);
};
beforeEach(() => {
  g = newGame({ name: 'Pupil', face: 1, start: 'heir', seed: 11 });
  const x = found(g, YOU, { name: 'First Cup', color: 0x224466, glyph: 'coffee' }, 'coffee', 4e6);
  if (typeof x === 'string') throw new Error(x);
  c = x;
});

describe('goals', () => {
  it('count in any order', () => {
    checkGoals(g);
    // five places at once, although smaller goals are still open
    const before = goalBoard(g).map((x) => x.id);
    places(5);
    expect(g.goals).toContain('five');
    expect(g.goals).toContain('run3');
    expect(before).not.toContain('five');
    expect(new Set(g.goals).size).toBe(g.goals.length);
  });
  it('that the start already fulfils bring no points', () => {
    expect(g.goals).toContain('mil');
    expect(g.you.xp).toBe(0);
    // money of your own counts later, once it had a chance to disappear
    expect(g.goals).not.toContain('save');
  });
  it('are always a choice of a few', () => {
    const b = goalBoard(g);
    expect(b.length).toBe(8);
    expect(b.every((x) => GOAL[x.id] && !g.goals.includes(x.id))).toBe(true);
  });
  it('that are nearly done are never hidden behind far ones', () => {
    places(6);
    for (const tier of ['now', 'next', 'dream'] as const) {
      const all = GOALS.filter((q) => q.tier === tier && !g.goals.includes(q.id) && (!q.when || q.when(g)));
      const seen = goalBoard(g).filter((q) => q.tier === tier);
      expect(seen[0]).toBe(all[0]);
      const best = Math.max(...all.filter((q) => !seen.includes(q)).map((q) => q.at(g)), 0);
      for (const q of seen.slice(1)) expect(q.at(g)).toBeGreaterThanOrEqual(best);
    }
  });
  it('on the map begin with the next step and later stay until something is much closer', () => {
    checkGoals(g);
    pickAim(g);
    expect(aim(g)).toBe(goalBoard(g)[0]);
    places(6);
    while (g.week < 24) nextWeek(g);
    pickAim(g);
    const one = aim(g)!;
    const near = goalBoard(g).filter((q) => q.tier !== 'dream').map((q) => q.at(g));
    expect(one.at(g)).toBeGreaterThan(Math.max(...near) - 0.2001);
    // the same one again, as long as nothing changes
    pickAim(g);
    expect(aim(g)).toBe(one);
    g.goals.push(one.id);
    expect(aim(g)).not.toBe(one);
  });
  it('count weeks without a loss, but not the years before a company was yours', () => {
    places(1);
    for (let i = 0; i < 6; i++) nextWeek(g);
    c.wkNet = c.wkNet.map(() => 500);
    const was = streak(g);
    expect(was).toBeGreaterThan(3);
    c.wkNet[c.wkNet.length - 3] = -4000;
    expect(streak(g)).toBe(2);
    c.founded = g.week - 1;
    expect(streak(g)).toBe(1);
  });
  it('notice a loan that is paid back and shares sold for more than they cost', () => {
    inject(g, YOU, c, 5e5);
    places(1);
    expect(borrow(g, c, LOANS[0], 20e3)).toBeNull();
    expect(GOAL.repay.when!(g)).toBe(true);
    expect(GOAL.repay.at(g)).toBeLessThan(1);
    expect(repay(g, c, c.loans[0].id, c.loans[0].left)).toBeNull();
    expect(GOAL.repay.at(g)).toBe(1);
    const q = Object.values(g.cos).find((x) => x.listed !== null)!;
    expect(trade(g, YOU, q.id, 50)).toBeNull();
    g.you.cost[q.id] = tradeQuote(g, YOU, q, -50).total + 5000;
    trade(g, YOU, q.id, -25);
    expect(GOAL.gain.at(g)).toBeLessThan(1);
    g.you.cost[q.id] = 10;
    trade(g, YOU, q.id, -25);
    expect(GOAL.gain.at(g)).toBe(1);
  });
});

describe('abilities', () => {
  it('that give time give the first hour at once', () => {
    g.you.offer = ['time', 'fast', 'numbers'];
    const was = g.you.time;
    choosePerk(g, 'time');
    expect(g.you.perks).toContain('time');
    expect(g.you.time).toBe(was + 1);
    choosePerk(g, 'numbers');
    expect(g.you.perks).not.toContain('numbers');
  });
});
