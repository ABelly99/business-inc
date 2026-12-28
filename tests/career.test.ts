import { beforeEach, describe, expect, it } from 'vitest';
import { found, openLocation, rentFor } from '../src/sim/actions';
import { draft, freeSites } from '../src/sim/delegate';
import { EVENTS, eventWeek } from '../src/sim/events';
import { newGame } from '../src/sim/game';
import { checkGoals, GOAL, goalBoard } from '../src/sim/goals';
import { YOU } from '../src/sim/own';
import { makePerson } from '../src/sim/people';
import { waiting } from '../src/sim/say';
import type { Company, Game } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';
import { audit } from './helpers';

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
    expect(b.length).toBe(6);
    expect(b.every((x) => GOAL[x.id] && !g.goals.includes(x.id))).toBe(true);
  });
});

describe('letters', () => {
  const run = (skill: number) => {
    places(4);
    for (let i = 0; i < 6; i++) nextWeek(g);
    if (skill) for (const u of c.units) u.mgr = makePerson(g, 'manager', skill);
    g.inbox = [];
    let asked = 0;
    let answered = 0;
    for (let i = 0; i < 400; i++) {
      g.flags = Object.fromEntries(Object.entries(g.flags).filter(([k]) => !k.startsWith('ev_')));
      eventWeek(g);
      for (const m of g.inbox) {
        if (m.by) {
          answered++;
          expect(m.read).toBe(true);
          expect(m.done).toBeTruthy();
        } else if (m.opts) asked++;
      }
      g.inbox = [];
    }
    expect(audit(g)).toBeNull();
    return answered / (asked + answered);
  };
  it('all come to you while there is no manager', () => expect(run(0)).toBe(0));
  it('about everyday matters stay with good managers', () => expect(run(8)).toBeGreaterThan(0.3));
  it('name an option that exists', () => {
    for (const e of EVENTS) for (const i of [e.mgr, e.ceo, e.def]) if (i !== undefined) expect(i).toBeLessThan(4);
  });
  it('leave the big decisions to you', () => {
    for (const id of ['board', 'hostile', 'interview', 'friend', 'hot', 'leaving', 'empty']) {
      const e = EVENTS.find((x) => x.id === id);
      expect(e?.mgr ?? e?.ceo).toBeUndefined();
    }
    expect(waiting(g).length).toBe(0);
  });
});
