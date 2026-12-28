/** Fresh companies and an empty world. */
import type { Glyph } from '../data/glyphs';
import { books0, flow0 } from './core';
import type { Company, Eco, Game, Sector, Stats, You } from './types';

export const VERSION = 2;
export interface Seed {
  id: string;
  name: string;
  sector: Sector;
  color: number;
  glyph: Glyph;
  tick: string;
}
export function newCompany(s: Seed, week: number, shares: number, holders: Record<string, number>): Company {
  return {
    ...s, founded: week, shares, holders, listed: null, price: 0, px: [], pxl: [], mood: 0, payout: 0, books: books0(), loans: [], units: [], brand: 0.05, rep: 0.5,
    hq: { site: null, rent: 0, floors: {}, book: 0, exec: {}, free: {}, done: [], lab: null, camp: {} },
    wk: flow0(), prev: null, qtd: flow0(), quarters: [], wkRev: [], wkNet: [], wkOp: [], cost: {}, salary: 0, ceo: null, stance: 'balanced', budget: 0, ai: null, ext: null,
    trust: 0.4, dry: 0, log: [], dead: false,
  };
}
export const eco0 = (): Eco => ({ phase: 'growth', left: 60, conf: 1, rate: 0.045, fuel: 1, beans: 1, tour: 1, permit: 36e3, bull: 0, fund: 100, fundPx: [100] });
export const stats0 = (): Stats => ({ opened: 0, closed: 0, bought: 0, merged: 0, ipos: 0, trades: 0, bestWeek: 0, hires: 0, served: { coffee: 0, hotel: 0, taxi: 0, airline: 0 } });
export const you0 = (name: string, face: number, start: string, cash: number): You => ({
  name, face, start, cash, debt: 0, fund: 0, fundCost: 0, home: 'home0', homes: ['home0'], items: [], gave: 0, xp: 0, level: 1, perks: [], offer: null, time: 3, worth: [cash], worthL: [cash],
  cost: {}, income: { pay: 0, div: 0, other: 0 }, incomePrev: { pay: 0, div: 0, other: 0 }, rank: 0, bestRank: 0,
});
export function emptyGame(seed: number, you: You): Game {
  return {
    v: VERSION, rng: seed | 0, seed, week: 0, you, cos: {}, order: [], people: {}, eco: eco0(), weather: 'clear', nextWeather: 'snow', pool: [], heads: [], poolWeek: 0, inbox: [], news: [],
    papers: [], goals: [], years: [], since: { w: 0, worth: 0, rank: 0, goals: 0, opened: 0, hires: 0, bought: 0, letters: 0, served: stats0().served, earned: 0 }, vow: null, vows: null, tut: 0, stats: stats0(), report: null, buzz: {}, projects: [], uid: 1, flags: {}, focus: '',
  };
}
export const addCompany = (g: Game, c: Company) => {
  g.cos[c.id] = c;
  if (!g.order.includes(c.id)) g.order.push(c.id);
  return c;
};
