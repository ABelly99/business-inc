import { beforeEach, describe, expect, it } from 'vitest';
import { SITE, SITES } from '../src/city/grid';
import { billFor, deal, found, meet, openLocation, rentFor } from '../src/sim/actions';
import { draft, freeSites, trim } from '../src/sim/delegate';
import { newGame } from '../src/sim/game';
import { YOU } from '../src/sim/own';
import { letNow, strong } from '../src/sim/streets';
import type { Company, Game, Industry } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';

let g: Game;
let c: Company;
const firm = (sector: Industry, cash: number) => {
  g.you.cash += cash;
  const x = found(g, YOU, { name: `Test ${sector} ${Object.keys(g.cos).length}`, color: 0x224466, glyph: 'coffee' }, sector, cash);
  if (typeof x === 'string') throw new Error(x);
  return x;
};
beforeEach(() => {
  g = newGame({ name: 'Pupil', face: 1, start: 'banker', seed: 77 });
  c = firm('coffee', 6e5);
});
const rented = () => SITES.filter((s) => letNow(g, s.id));

describe('addresses that somebody still rents', () => {
  it('differ from career to career and leave enough to choose from', () => {
    const other = newGame({ name: 'Pupil', face: 1, start: 'banker', seed: 78 });
    const a = freeSites(g, 'coffee').map((s) => s.id);
    const b = freeSites(other, 'coffee').map((s) => s.id);
    expect(a.filter((x) => !b.includes(x)).length).toBeGreaterThan(5);
    for (const x of [g, other]) {
      expect(freeSites(x, 'coffee').length).toBeGreaterThan(18);
      expect(freeSites(x, 'hotel').length).toBeGreaterThan(4);
      expect(freeSites(x, 'taxi').length).toBeGreaterThan(2);
    }
  });
  it('cannot be taken before the lease ends', () => {
    const s = rented().find((x) => x.kind === 'shop')!;
    const u = draft(g, c, s.id, 'coffee', 'classic');
    expect(openLocation(g, c, u)).toMatch(/lease/);
    expect(c.units.length).toBe(0);
  });
  it('come free in their week, with a line in the paper and a note for an owner who could use them', () => {
    const id = rented().find((x) => x.kind === 'shop' && strong(x.id))!.id;
    const mine = freeSites(g, 'coffee')[0].id;
    expect(openLocation(g, c, draft(g, c, mine, 'coffee', 'classic'))).toBeNull();
    g.flags[`keep_${id}`] = g.week + 2;
    nextWeek(g);
    expect(letNow(g, id)).toBe(true);
    const r = nextWeek(g);
    expect(letNow(g, id)).toBe(false);
    expect(freeSites(g, 'coffee').some((s) => s.id === id)).toBe(true);
    expect(g.news.some((n) => n.b.includes(SITE[id].name))).toBe(true);
    expect(r.notes.find((n) => n.go === `site:${id}`)?.t).toMatch(/for lease: [\d,]+ people a week/);
  });
  it('can be found by walking through an area', () => {
    const s = rented().find((x) => x.kind === 'shop')!;
    for (let i = 0; i < 40 && letNow(g, s.id); i++) {
      g.you.time = 1;
      for (const x of SITES) delete g.flags[`deal_${x.id}`];
      meet(g, 'scout', c, s.area);
    }
    expect(letNow(g, s.id)).toBe(false);
    expect(freeSites(g, 'coffee').some((x) => x.id === s.id)).toBe(true);
  });
  it('all come free one day', () => {
    const last = Math.max(...rented().map((s) => g.flags[`keep_${s.id}`]));
    expect(last).toBeLessThanOrEqual(150);
    expect(deal(g, rented()[0].id)).toBe(false);
  });
});

describe('the first plan', () => {
  it('is cut to the money of the company, whatever it runs', () => {
    for (const [kind, cash] of [['coffee', 13e4], ['taxi', 45e4], ['hotel', 21e5]] as const) {
      const x = firm(kind, cash);
      let fits = 0;
      for (const s of freeSites(g, kind)) {
        const d = draft(g, x, s.id, kind, 'classic');
        d.rent = rentFor(g, s.id);
        const u = trim(g, x, d, x.books.cash);
        const full = billFor(g, x, d).total;
        const cut = billFor(g, x, u).total;
        expect(cut).toBeLessThanOrEqual(full);
        if (cut <= x.books.cash) fits++;
      }
      expect(fits, kind).toBeGreaterThan(1);
    }
  });
  it('stays as it is when there is enough money', () => {
    const s = freeSites(g, 'coffee')[0].id;
    const d = draft(g, c, s, 'coffee', 'classic');
    expect(trim(g, c, d, 5e6)).toBe(d);
  });
});
