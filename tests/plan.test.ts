import { beforeEach, describe, expect, it } from 'vitest';
import { SITE } from '../src/city/grid';
import { billFor, found, openLocation } from '../src/sim/actions';
import { freeSites } from '../src/sim/delegate';
import { outlook } from '../src/sim/forecast';
import { newGame } from '../src/sim/game';
import { YOU } from '../src/sim/own';
import { firmFor, firstPlan, glance } from '../src/sim/plan';
import type { Company, Game, Industry } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';

let g: Game;
let c: Company;
const own = (sector: Industry, x: number) => {
  const r = found(g, YOU, { name: `My ${sector}`, color: 0x224466, glyph: 'coffee' }, sector, x);
  if (typeof r === 'string') throw new Error(r);
  return r;
};
beforeEach(() => {
  g = newGame({ name: 'Finder', face: 1, start: 'heir', seed: 12 });
  c = own('coffee', 3e6);
});

describe('the first look at an address', () => {
  it('says the same as the plan behind it', () => {
    const cos: Record<string, Company> = { coffee: c, taxi: own('taxi', 1.2e6), hotel: own('hotel', 1.5e6) };
    for (const kind of ['coffee', 'taxi', 'hotel'] as const) {
      const all = freeSites(g, kind);
      expect(all.length).toBeGreaterThan(1);
      for (const s of all) {
        const u = firstPlan(g, cos[kind], s.id, kind);
        const o = outlook(g, cos[kind], u);
        const x = glance(g, s.id, kind, cos[kind]);
        const p = (o.lo + o.hi) / 2;
        expect(x.back > 0, `${kind} ${s.id}`).toBe(p > 0);
        if (p > 0) expect(x.back).toBeCloseTo(billFor(g, cos[kind], u).total / p, 5);
        if (x.mood === 'bad') expect(x.t).toMatch(/lose money|get by/);
        else expect(x.t).toMatch(/costs \$[\d.]+[kM] here and earns it back in about [\d.]+ (weeks?|years?)\.$/);
      }
    }
  });
  it('changes nothing, not even the dice', () => {
    const before = JSON.stringify(g);
    for (const s of freeSites(g, 'coffee')) glance(g, s.id, 'coffee', c);
    for (const s of freeSites(g, 'hotel')) glance(g, s.id, 'hotel');
    expect(JSON.stringify(g)).toBe(before);
  });
  it('also answers for a kind of company that you do not have yet', () => {
    expect(firmFor(g, 'hotel')).toBeUndefined();
    const moods = new Set(freeSites(g, 'hotel').map((s) => glance(g, s.id, 'hotel').mood));
    expect(moods.has('good')).toBe(true);
    expect(freeSites(g, 'taxi').some((s) => glance(g, s.id, 'taxi').mood === 'good')).toBe(true);
  });
  it('keeps its word: a plain café at the best address earns its price back in about the time it named', () => {
    const best = freeSites(g, 'coffee').map((s) => ({ s, x: glance(g, s.id, 'coffee', c) })).filter((a) => a.x.back).sort((a, b) => a.x.back - b.x.back)[0];
    const u = firstPlan(g, c, best.s.id, 'coffee');
    const price = billFor(g, c, u).total;
    expect(openLocation(g, c, u)).toBeNull();
    while (u.build > 0) nextWeek(g);
    let sum = 0;
    let n = 0;
    while (sum < price && n < 200) {
      nextWeek(g);
      sum += u.hist[u.hist.length - 1].p;
      n++;
    }
    expect(n, `${SITE[best.s.id].name} promised ${Math.round(best.x.back)} weeks`).toBeLessThan(best.x.back * 1.8 + 10);
  });
});
