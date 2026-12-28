import { beforeEach, describe, expect, it } from 'vitest';
import { billFor, found, openLocation, setSalary } from '../src/sim/actions';
import { freeSites } from '../src/sim/delegate';
import { answer } from '../src/sim/events';
import { newGame } from '../src/sim/game';
import { YOU } from '../src/sim/own';
import { firstPlan, glance } from '../src/sim/plan';
import type { Company, Game, Industry, UnitOf } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';
import { because, between, skyLine } from '../src/sim/why';

let g: Game;
let c: Company;
const start = (seed: number, sector: Industry, x: number, places: number) => {
  g = newGame({ name: 'Asker', face: 1, start: 'heir', seed });
  const r = found(g, YOU, { name: 'Why Not', color: 0x224466, glyph: 'coffee' }, sector, x);
  if (typeof r === 'string') throw new Error(r);
  c = r;
  const best = freeSites(g, sector).map((s) => ({ s, x: glance(g, s.id, sector, c) })).filter((a) => a.x.back).sort((a, b) => a.x.back - b.x.back);
  for (const b of best.slice(0, places)) {
    const u = firstPlan(g, c, b.s.id, sector);
    expect(billFor(g, c, u).total).toBeLessThan(c.books.cash);
    expect(openLocation(g, c, u)).toBeNull();
  }
};
const week = () => {
  const r = nextWeek(g);
  for (const m of g.inbox.filter((q) => q.opts && !q.done)) answer(g, m.id, 1);
  return r;
};

describe('why a week went as it did', () => {
  beforeEach(() => start(21, 'coffee', 3e6, 3));
  it('adds up: places plus the rest are the profit of the company', () => {
    setSalary(c, 900);
    let named = 0;
    for (let i = 0; i < 60; i++) {
      const r = week();
      const row = r.co.find((x) => x.id === c.id);
      const rest = between(c, r);
      const places = r.units.reduce((t, u) => t + u.profit, 0);
      expect(Math.abs(places + (rest?.v ?? 0) - (row?.net ?? 0)), `week ${g.week}`).toBeLessThan(25);
      if (rest?.t.includes('our salary')) named++;
    }
    expect(named).toBeGreaterThan(20);
  });
  it('names the weather once for the city, and never for a single place', () => {
    let sky = 0;
    const words = new Set<string>();
    for (let i = 0; i < 104; i++) {
      const r = week();
      if (r.sky) sky++;
      for (const u of r.units) if (u.why) words.add(u.why);
    }
    expect(sky).toBeGreaterThan(20);
    expect(sky).toBeLessThan(80);
    expect(words.size).toBeGreaterThan(5);
    for (const w of words) expect(w).not.toMatch(/rain|snow|dry|weather/i);
  });
  it('sees that you raised the prices', () => {
    for (let i = 0; i < 20; i++) week();
    const u = c.units.find((x) => x.build <= 0) as UnitOf<'coffee'>;
    const was = u.last;
    u.cfg.price *= 1.35;
    nextWeek(g);
    if (!was || !u.last) throw new Error('no results');
    // whatever the sky did, a third on top of the prices is what people talk about
    expect(because(g, u, was, u.last, g.weather)).toMatch(/Higher prices|Guests spend more/);
  });
});
it('knows that a cab loves what a café hates', () => {
  const both = new Set<Industry>(['coffee', 'taxi']);
  expect(skyLine(both, 'clear', 'rain')).toBe('Rain all week: cafés are quieter, cabs are busy');
  expect(skyLine(new Set<Industry>(['taxi']), 'clear', 'snow')).toBe('Snow all week: cabs are busy');
  expect(skyLine(new Set<Industry>(['coffee']), 'snow', 'clear')).toBe('Dry again: cafés fill up');
  expect(skyLine(new Set<Industry>(['hotel', 'airline']), 'clear', 'snow')).toBe('');
  expect(skyLine(both, 'clear', 'cloud')).toBe('');
});
it('links the rain fares of a depot to the rain', () => {
  start(33, 'taxi', 3e6, 1);
  const u = c.units[0] as UnitOf<'taxi'>;
  u.cfg.surge = true;
  const words = new Set<string>();
  for (let i = 0; i < 80; i++) for (const x of week().units) if (x.why) words.add(x.why);
  expect([...words].some((w) => /(Rain|Snow) fares paid off/.test(w))).toBe(true);
  expect(words.has('A dry week, so no rain fares')).toBe(true);
});
