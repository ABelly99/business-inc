/** What people expect from a plan. Honest, but a range: nobody knows the future exactly. */
import { quote } from './core';
import { type Around, around, firstYear, floor, settled } from './eval';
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
