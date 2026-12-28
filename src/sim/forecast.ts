/** What people expect from a plan. Honest, but a range: nobody knows the future exactly. */
import { quote } from './core';
import { type Around, around, cloneUnit, firstYear, floor, settled } from './eval';
import { money, payback } from './say';
import type { Company, Game, Unit, UnitEval } from './types';

const hash = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0;
  return (Math.abs(h) % 1000) / 1000;
};
export interface Outlook {
  /** weekly profit, careful and hopeful */
  lo: number;
  hi: number;
  /** what the plan leads to once it has settled */
  e: UnitEval;
  /** width of the range, 0.1 = plus or minus ten percent */
  blur: number;
}
/** How sure the experts are: a finance department and a good eye make the range narrower. */
export const blurOf = (g: Game, c: Company, open = false) => (g.you.perks.includes('numbers') ? 0.6 : 1) * [0.26, 0.17, 0.12, 0.08][floor(c, 'finance')] * (open ? 0.5 : 1);
/** What a new place earns in an average week of its first year. */
export const prospect = (g: Game, c: Company, u: Unit, steps = 6, ar: Around = around(g, c, u)) =>
  firstYear(g, c, u, quote(null, u.site, u.kind, u.cfg, g.eco.permit).bill.reduce((t, b) => t + (b.acct === 'fixed' ? b.amt : 0), 0), steps, ar);
/** A plan is judged by its first year, a running place by the weeks ahead of it. */
export function outlook(g: Game, c: Company, u: Unit, ar: Around = around(g, c, u), steps = 6): Outlook {
  const e = u.build > 0 || !u.hist.length ? prospect(g, c, u, steps, ar) : settled(g, c, u, steps, ar);
  const blur = blurOf(g, c, u.hist.length > 6);
  const span = blur * Math.max(Math.abs(e.profit), e.rev * 0.11);
  const off = (hash(u.site + u.kind) - 0.5) * span * 1.1;
  return { lo: e.profit + off - span, hi: e.profit + off + span, e, blur };
}
/**
 * What an investment in a running place brings a week once guests and team have got used to it, before the new things lose value.
 * The real action is tried on a copy that has all the money in the world, so this can never say something else than what happens.
 */
export function gain(g: Game, c: Company, u: Unit, invest: (c: Company, u: Unit) => string | null, ar: Around = around(g, c, u)): number {
  const purse: Company = { ...c, books: { ...c.books, cash: 1e15 }, wk: { ...c.wk } };
  const t = cloneUnit(u);
  if (invest(purse, t)) return 0;
  t.book = u.book;
  return settled(g, c, t, 6, ar).profit - settled(g, c, u, 6, ar).profit;
}
/** Forecasts are never exact, so two digits are enough. */
const about = (x: number) => {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, Math.abs(x)))) - 1);
  return money(Math.round(Math.abs(x) / p) * p);
};
/** An investment in one sentence. x = what it brings a week */
export function worth(x: number, cost: number): string {
  if (Math.abs(x) < 25) return 'It would change almost nothing here.';
  if (x < 0) return `About ${about(x)} less a week. Nobody here pays for it.`;
  if (cost / x > 52 * 60) return `About ${about(x)} more a week. Your grandchildren would see the money again.`;
  return `About ${about(x)} more a week, earned back after ${payback(cost / x)}.`;
}
