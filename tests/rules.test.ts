/** Small rules that a player would notice at once if they broke. */
import { describe, expect, it } from 'vitest';
import { SITE, SITES } from '../src/city/grid';
import { addRooms, restar, toggleMenu } from '../src/sim/actions';
import { brews, HOURS } from '../src/sim/data/offers';
import { draft } from '../src/sim/delegate';
import { evalUnit, hotelNeed, settled } from '../src/sim/eval';
import { newGame } from '../src/sim/game';
import { addCompany, newCompany } from '../src/sim/make';
import { live } from '../src/sim/own';
import type { Industry, UnitOf } from '../src/sim/types';

function place<K extends Industry>(kind: K, site: string) {
  const g = newGame({ name: 'Tester', face: 1, start: 'heir', seed: 21 });
  const c = newCompany({ id: 'probe', name: 'Probe', sector: kind, color: 0, glyph: 'star', tick: 'PRB' }, 0, 1, { you: 1 });
  c.brand = 0.4;
  c.books.cash = 1e9;
  addCompany(g, c);
  const u = draft(g, c, site, kind, 'classic') as UnitOf<K>;
  u.rent = SITE[site].price;
  u.build = 0;
  return { g, c, u };
}
const first = (kind: string) => SITES.filter((s) => s.kind === kind).map((s) => s.id);
/** a lot with room to grow */
const wide = SITES.filter((s) => s.kind === 'lot').sort((a, b) => b.size - a.size)[0].id;

describe('a café', () => {
  it('never runs out of coffee on its menu', () => {
    const { u } = place('coffee', first('shop')[0]);
    u.cfg.menu = ['filter', 'latte', 'tea', 'pastry'];
    expect(toggleMenu(u, 'filter')).toBeNull();
    expect(toggleMenu(u, 'latte')).toMatch(/coffee/);
    expect(u.cfg.menu).toContain('latte');
  });
  it('sells coffee under every manager in the city', () => {
    const { g } = place('coffee', first('shop')[0]);
    for (const c of live(g)) for (const u of c.units) if (u.kind === 'coffee') expect(brews(u.cfg.menu), `${c.name}, ${u.site}`).toBe(true);
  });
  it('opens with the team that its street needs', () => {
    const teams: [number, number][] = [];
    const { g, c } = place('coffee', first('shop')[0]);
    for (const site of first('shop')) {
      const u = draft(g, c, site, 'coffee', 'classic');
      if (u.kind !== 'coffee') continue;
      u.rent = SITE[site].price;
      u.build = 0;
      const e = settled(g, c, u, 8);
      teams.push([e.want, u.staff.n]);
      // nobody queues around the block, and nobody reads the paper all day unless the shift needs that many people
      expect(e.util, site).toBeLessThan(1.25);
      if (u.staff.n > HOURS[u.cfg.hours].min) expect(e.util, site).toBeGreaterThan(0.68);
    }
    teams.sort((a, b) => a[0] - b[0]);
    expect(teams[teams.length - 1][1]).toBeGreaterThan(teams[0][1]);
  });
});

describe('a hotel', () => {
  it('hires along when it grows or gets another star', () => {
    const { c, u } = place('hotel', wide);
    u.cfg.rooms = 40;
    u.cfg.star = 3;
    u.staff.n = Math.round(hotelNeed(c, u));
    const small = u.staff.n;
    expect(addRooms(c, u, 20)).toBeNull();
    expect(u.staff.n).toBeGreaterThan(small);
    const big = u.staff.n;
    expect(restar(c, u, 4)).toBeNull();
    expect(u.staff.n).toBeGreaterThan(big);
    expect(u.staff.n / hotelNeed(c, u)).toBeGreaterThan(0.9);
  });
  it('cannot sell rooms that nobody cleans', () => {
    const { g, c, u } = place('hotel', wide);
    u.staff.n = Math.round(hotelNeed(c, u));
    // everybody in the city knows it
    u.aw = 0.95;
    const full = evalUnit(g, c, u).vol;
    u.staff.n = 1;
    expect(evalUnit(g, c, u).vol).toBeLessThan(full * 0.35);
  });
});
