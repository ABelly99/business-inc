/** Your own money: net worth, homes, collection, rank among the rich. */
import { homeIndex, homesValue, mortgageRate } from './bank';
import { HOME, ITEM } from './data/life';
import { cap, stakeValue } from './market';
import { live, stake, YOU } from './own';
import type { Game } from './types';

export interface WorthParts {
  cash: number;
  shares: number;
  fund: number;
  homes: number;
  items: number;
  debt: number;
  total: number;
}
export const fundValue = (g: Game) => g.you.fund * g.eco.fund;
export function itemValue(g: Game, id: string): number {
  const i = ITEM[id];
  const w = g.week - (g.flags[`item_${id}`] ?? g.week);
  return i.price * Math.max(0.35, (1 + i.drift) ** (w / 52)) * (i.price < 2000 ? 0.5 : 0.96);
}
export function worthParts(g: Game): WorthParts {
  const shares = live(g).reduce((t, c) => t + ((c.holders[YOU] ?? 0) > 0 ? stakeValue(g, YOU, c.id) : 0), 0);
  const p = { cash: g.you.cash, shares, fund: fundValue(g), homes: homesValue(g), items: g.you.items.reduce((t, i) => t + itemValue(g, i), 0), debt: g.you.debt };
  return { ...p, total: p.cash + p.shares + p.fund + p.homes + p.items - p.debt };
}
export const worth = (g: Game) => worthParts(g).total;
/** Rent, food, taxis and keeping the houses warm. */
export const livingCost = (g: Game) => g.you.homes.reduce((t, h) => t + (h === g.you.home ? HOME[h].run : HOME[h].run * 0.35), 0) + (g.you.debt * mortgageRate(g)) / 52;
export const homePrice = (g: Game, id: string) => Math.round((HOME[id].price * homeIndex(g)) / 1000) * 1000;

export interface Rich {
  id: string;
  name: string;
  face: number;
  worth: number;
  line: string;
  you: boolean;
}
export function richList(g: Game): Rich[] {
  const out: Rich[] = Object.values(g.people).map((p) => ({
    id: p.id, name: p.name, face: p.face, line: p.line, you: false,
    worth: p.other + live(g).reduce((t, c) => t + ((c.holders[p.id] ?? 0) > 0 ? stake(c, p.id) * cap(g, c) : 0), 0),
  }));
  out.push({ id: YOU, name: g.you.name, face: g.you.face, line: '', you: true, worth: worth(g) });
  return out.sort((a, b) => b.worth - a.worth);
}
