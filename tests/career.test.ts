import { beforeEach, describe, expect, it } from 'vitest';
import { found, openLocation, rentFor } from '../src/sim/actions';
import { draft, freeSites } from '../src/sim/delegate';
import { newGame } from '../src/sim/game';
import { checkGoals, choosePerk, GOAL, goalBoard } from '../src/sim/goals';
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
