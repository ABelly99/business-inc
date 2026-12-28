import { beforeEach, describe, expect, it } from 'vitest';
import list from '../src/ui/screens/list.ts?raw';
import { SITE } from '../src/city/grid';
import { found, hireManager, openLocation, rentFor } from '../src/sim/actions';
import { endTour, isNew, learn, lesson, MEET, met, tip, whereTo, word } from '../src/sim/coach';
import { quote } from '../src/sim/core';
import { STARTS } from '../src/sim/data/life';
import { draft, freeSites, styleFor } from '../src/sim/delegate';
import { prospect } from '../src/sim/forecast';
import { newGame } from '../src/sim/game';
import { GOALS } from '../src/sim/goals';
import { YOU } from '../src/sim/own';
import { firstPlan } from '../src/sim/plan';
import type { Company, Game } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';

let g: Game;
let c: Company;
const start = (kind: 'barista' | 'student' | 'banker' | 'heir', seed = 5) => {
  g = newGame({ name: 'Pupil', face: 1, start: kind, seed });
  const x = found(g, YOU, { name: 'First Cup', color: 0x224466, glyph: 'coffee' }, 'coffee', g.you.cash * STARTS.find((s) => s.id === kind)!.stake);
  if (typeof x === 'string') throw new Error(x);
  c = x;
  g.tut = 1;
};
const open = (site: string) => {
  const u = draft(g, c, site, 'coffee', 'classic');
  u.rent = rentFor(g, site);
  expect(openLocation(g, c, u)).toBeNull();
  return u;
};
/** The plan as the screen shows it first. */
const plan = (site: string) => firstPlan(g, c, site, 'coffee');
/** Links are plain text, so check that the thing at the other end exists. */
const leads = (go: string) => {
  const [k, id] = go.split(':');
  if (k === 'unit' || k === 'hire') return Object.values(g.cos).some((x) => x.units.some((u) => u.id === id));
  if (['hq', 'co', 'loan', 'ipo'].includes(k)) return !!g.cos[id] && !g.cos[id].dead;
  if (k === 'room') return new RegExp(`\\b${id}\\b`).test(list);
  if (k === 'lens') return ['free', 'coffee', 'office'].includes(id);
  if (k === 'found') return ['', 'airline', 'hotel', 'taxi', 'holding', undefined].includes(id);
  return k === 'career' || k === 'market' || k === 'mail';
};

describe('the first weeks with Ruth', () => {
  beforeEach(() => start('barista'));
  it('goes through every step in order', () => {
    const l = lesson(g);
    expect(l?.id).toBe('pick');
    const u = open(l!.say.map!.sites![0]);
    expect(lesson(g)?.id).toBe('wait');
    while (u.build > 0) nextWeek(g);
    expect(lesson(g)?.id).toBe('in');
    learn(g, 'in');
    expect(lesson(g)?.id).toBe('act');
    learn(g, 'act');
    expect(lesson(g)?.id).toBe('price');
    learn(g, 'price');
    expect(lesson(g)?.id).toBe('run');
    for (let i = 0; i < 5; i++) nextWeek(g);
    expect(lesson(g)?.id).toBe('end');
    endTour(g);
    expect(lesson(g)).toBeNull();
    expect(tip(g)).toBeNull();
  });
  it('says the same under the results of a week, for people who never look at the map', () => {
    const u = open(lesson(g)!.say.map!.sites![0]);
    expect(word(g)).toBeNull();
    while (u.build > 0) nextWeek(g);
    expect(word(g)?.go).toBe(`unit:${u.id}`);
    learn(g, 'in');
    learn(g, 'act');
    expect(word(g)?.go).toBe(`unit:${u.id}:offer`);
    learn(g, 'price');
    expect(word(g)).toBeNull();
    for (let i = 0; i < 5; i++) nextWeek(g);
    expect(word(g)?.ok).toBe('Thanks, Ruth');
  });
  it('does not ask for prices when a manager sets them', () => {
    const u = open(lesson(g)!.say.map!.sites![0]);
    while (u.build > 0) nextWeek(g);
    learn(g, 'in');
    learn(g, 'act');
    expect(lesson(g)?.id).toBe('price');
    c.books.cash += 50e3;
    expect(hireManager(g, c, u, g.pool[0].id)).toBeNull();
    expect(lesson(g)?.id).toBe('run');
    expect(word(g)).toBeNull();
  });
  it('stops by itself when nobody listens', () => {
    const u = open(lesson(g)!.say.map!.sites![0]);
    while (u.build > 0) nextWeek(g);
    expect(lesson(g)?.id).toBe('in');
    for (let i = 0; i < 14; i++) nextWeek(g);
    expect(lesson(g)).toBeNull();
    expect(g.tut).toBe(0);
  });
  it('can be skipped at any time', () => {
    endTour(g);
    expect(lesson(g)).toBeNull();
  });
  it('explains a room only once', () => {
    for (const k in MEET) {
      expect(isNew(g, k)).toBe(true);
      met(g, k);
      expect(isNew(g, k)).toBe(false);
    }
  });
});

describe('Ruth lets go', () => {
  it('of the tour a few weeks after her last word, and of a sentence that nobody follows', () => {
    start('barista');
    open(lesson(g)!.say.map!.sites![0]);
    let weeks = 0;
    while (g.tut && weeks < 40) {
      nextWeek(g);
      weeks++;
    }
    expect(g.tut).toBeFalsy();
    expect(weeks).toBeLessThan(20);
    let same = 0;
    let last = '';
    for (let i = 0; i < 60; i++) {
      nextWeek(g);
      const id = tip(g)?.id ?? '';
      same = id && id === last ? same + 1 : 0;
      last = id;
      expect(same, id).toBeLessThan(7);
    }
  });
  it('but reminds an owner without money of their own to take a salary', () => {
    start('student');
    expect(openLocation(g, c, plan(lesson(g)!.say.map!.sites![0]))).toBeNull();
    for (let i = 0; i < 10; i++) nextWeek(g);
    endTour(g);
    nextWeek(g);
    nextWeek(g);
    g.you.cash = 0;
    c.salary = 0;
    c.books.cash = 9e4;
    c.wkOp = c.wkOp.map(() => 2500);
    expect(tip(g)).toMatchObject({ id: 'pay', go: `money:${c.id}` });
    c.salary = 600;
    expect(tip(g)?.id).not.toBe('pay');
  });
});

describe('the marked corners', () => {
  for (const kind of ['barista', 'student', 'banker', 'heir'] as const) {
    it(`are free, affordable, close together and earn money for the ${kind}`, () => {
      for (let seed = 1; seed < 7; seed++) {
        start(kind, seed * 31);
        const sites = lesson(g)!.say.map!.sites!;
        expect(sites.length).toBe(3);
        const free = new Set(freeSites(g, 'coffee').map((s) => s.id));
        for (const id of sites) {
          expect(free.has(id)).toBe(true);
          const u = plan(id);
          expect(quote(g, id, 'coffee', u.cfg).total + u.rent * 8).toBeLessThan(c.books.cash);
          expect(prospect(g, c, u).profit).toBeGreaterThan(400);
        }
        // three different streets make a choice, three alike do not
        expect(new Set(sites.map((id) => SITE[id].area)).size).toBeGreaterThan(1);
        expect(new Set(sites.map((id) => styleFor(id))).size).toBeGreaterThan(1);
        const xs = sites.map((id) => SITE[id].x - SITE[id].z);
        expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(400);
      }
    });
  }
  it('carry a beginner who signs the first plan and then only presses the big button', () => {
    for (const [kind, seed] of [['student', 62], ['student', 124], ['barista', 93]] as const) {
      start(kind, seed);
      const before = c.books.cash;
      const u = plan(lesson(g)!.say.map!.sites![seed % 3]);
      const cost = quote(g, u.site, 'coffee', u.cfg).total;
      expect(openLocation(g, c, u)).toBeNull();
      for (let i = 0; i < 30; i++) {
        nextWeek(g);
        expect(c.books.cash).toBeGreaterThan(0);
      }
      expect(c.books.cash).toBeGreaterThan(before - cost);
    }
  });
});

describe('links', () => {
  it('from goals and tips lead to something that exists', () => {
    start('heir');
    let bad: string[] = [];
    const look = () => {
      for (const q of GOALS) {
        const go = whereTo(g, q.id);
        if (go && !leads(go)) bad.push(`${q.id}: ${go}`);
      }
      const t = tip(g);
      if (t && !leads(t.go)) bad.push(`tip ${t.id}: ${t.go}`);
    };
    look();
    const u = open(lesson(g)!.say.map!.sites![0]);
    look();
    endTour(g);
    for (let i = 0; i < 30; i++) {
      nextWeek(g);
      look();
    }
    expect(u.build).toBeLessThanOrEqual(0);
    bad = [...new Set(bad)];
    expect(bad).toEqual([]);
  });
  it('exist for every goal', () => {
    start('barista');
    expect(GOALS.filter((q) => !whereTo(g, q.id) && q.id !== 'press' && q.id !== 'merrick').map((q) => q.id)).toEqual([]);
  });
});
