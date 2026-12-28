/** Loans for companies and for you. */
import { avg, book, uid } from './core';
import { HOME } from './data/life';
import { floor } from './eval';
import { yours } from './own';
import { groupPerk } from './market';
import { clamp } from './rng';
import type { Company, Game, Loan } from './types';

export interface LoanKind {
  id: 'work' | 'grow' | 'prop';
  name: string;
  weeks: number;
  spread: number;
  note: string;
}
export const LOANS: LoanKind[] = [
  { id: 'work', name: 'Working capital', weeks: 52, spread: 0.03, note: 'One year. For a tight month or new stock.' },
  { id: 'grow', name: 'Expansion loan', weeks: 156, spread: 0.022, note: 'Three years. For the next locations.' },
  { id: 'prop', name: 'Property loan', weeks: 520, spread: 0.012, note: 'Ten years. Up to 70 % of your land and hotels.' },
];
export function rateOf(g: Game, c: Company, k: LoanKind): number {
  const load = c.books.loans / Math.max(1, c.books.fixed + c.books.land + c.books.permits + Math.max(0, c.books.cash));
  const you = yours(g, c.id);
  return clamp(
    g.eco.rate + k.spread + (1 - c.trust) * 0.045 + clamp(load, 0, 1.2) * 0.03 - [0, 0.006, 0.012, 0.018][floor(c, 'finance')] - (you && g.you.perks.includes('cheap') ? 0.01 : 0) - (groupPerk(g, c, 'bank') ? 0.01 : 0),
    0.02, 0.24,
  );
}
/** How much more a bank would lend. */
export function creditLeft(g: Game, c: Company, k?: LoanKind): number {
  const profit = Math.max(0, avg(c.wkOp, 13));
  const you = yours(g, c.id);
  const more = (you && g.you.perks.includes('banker') ? 1.33 : 1) * (groupPerk(g, c, 'trust') ? 1.25 : 1);
  const hotels = c.units.reduce((t, u) => t + (u.kind === 'hotel' ? u.book : 0), 0);
  const land = c.books.land;
  const prop = 0.7 * (land + hotels) - c.loans.reduce((t, l) => t + (l.name === 'Property loan' ? l.left : 0), 0);
  if (k?.id === 'prop') return Math.max(0, Math.round((prop * more) / 1000) * 1000);
  const base = 25e3 + 0.12 * Math.max(0, c.books.paid) * (c.units.length ? 1 : 0.6);
  const rest = 0.38 * Math.max(0, c.books.fixed - hotels) + 0.6 * c.books.permits + profit * 30 * (0.6 + c.trust * 0.8);
  const used = c.loans.reduce((t, l) => t + (l.name === 'Property loan' ? 0 : l.left), 0);
  return Math.max(0, Math.round(((base + rest) * more - used) / 1000) * 1000);
}
export function borrow(g: Game, c: Company, k: LoanKind, x: number): string | null {
  if (x < 1000) return 'Too small';
  if (x > creditLeft(g, c, k) + 1) return 'The bank will not go that far';
  const l: Loan = { id: uid(g, 'l'), name: k.name, left: x, rate: rateOf(g, c, k), weeks: k.weeks, pay: x / k.weeks };
  c.loans.push(l);
  book.borrow(c, x);
  return null;
}
const paidBack = (g: Game, c: Company) => {
  if (yours(g, c.id)) g.flags.repaid = (g.flags.repaid ?? 0) + 1;
};
export function repay(g: Game, c: Company, id: string, x: number): string | null {
  const l = c.loans.find((q) => q.id === id);
  if (!l) return 'Loan not found';
  x = Math.min(x, l.left);
  if (x > c.books.cash) return 'Not enough cash';
  l.left -= x;
  book.repay(c, x);
  if (l.left < 1) {
    book.repay(c, l.left);
    c.loans = c.loans.filter((q) => q.id !== id);
    paidBack(g, c);
  }
  return null;
}
/** Expensive help when the account is empty. */
export function emergency(g: Game, c: Company): number {
  const x = Math.round((Math.max(0, -c.books.cash) * 1.4 + 20e3) / 1000) * 1000;
  c.loans.push({ id: uid(g, 'l'), name: 'Emergency loan', left: x, rate: g.eco.rate + 0.12, weeks: 78, pay: x / 78 });
  book.borrow(c, x);
  c.dry = 0;
  c.trust = clamp(c.trust - 0.12, 0, 1);
  return x;
}
export function loansWeek(g: Game, c: Company) {
  for (const l of [...c.loans]) {
    book.expense(c, 'interest', (l.left * l.rate) / 52);
    const p = Math.min(l.left, l.pay);
    l.left -= p;
    l.weeks--;
    book.repay(c, p);
    if (l.left < 1 || l.weeks <= 0) {
      if (l.left > 0) book.repay(c, l.left);
      c.loans = c.loans.filter((x) => x.id !== l.id);
      paidBack(g, c);
      c.trust = clamp(c.trust + 0.03, 0, 1);
    }
  }
}
// ---------- you ----------
export const homesValue = (g: Game) => g.you.homes.reduce((t, h) => t + HOME[h].price * homeIndex(g), 0);
/** House prices drift with the city. */
export const homeIndex = (g: Game) => 1.028 ** (g.week / 52) * (0.75 + 0.25 * g.eco.conf);
export const mortgageLeft = (g: Game) => Math.max(0, Math.round((homesValue(g) * 0.6 - g.you.debt) / 1000) * 1000);
export const mortgageRate = (g: Game) => g.eco.rate + 0.018;
