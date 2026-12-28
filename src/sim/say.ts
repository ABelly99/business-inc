/** Letters, headlines and money words. */
import { uid } from './core';
import { pick, ri } from './rng';
import type { Game, Headline, Msg } from './types';

/** $1,250 · $48.2k · $3.4M · $1.2B */
export function money(n: number, full = false): string {
  const a = Math.abs(n);
  const s = n < 0 ? '−$' : '$';
  if (full || a < 1e4) return s + Math.round(a).toLocaleString('en-US');
  const f = (v: number, u: string) => `${s}${v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')}${u}`;
  if (a < 999.5e3) return f(a / 1e3, 'k');
  if (a < 999.5e6) return f(a / 1e6, 'M');
  return f(a / 1e9, 'B');
}
export const pct = (n: number, d = 0) => {
  const a = Math.abs(n * 100);
  return `${n < 0 ? '−' : ''}${a < 1000 ? a.toFixed(d) : Math.round(a).toLocaleString('en-US')} %`;
};

type Draft = Partial<Msg> & { title: string; body: string };
const STAFFERS = ['Assistant', 'Front desk', 'Accounts', 'City hall', 'Hudson Commercial Bank'];
export function mail(g: Game, m: Draft): Msg {
  const x: Msg = { id: uid(g, 'm'), w: g.week, from: 'Your assistant', role: 'Office', face: 7, read: false, tone: 'info', ...m };
  g.inbox.unshift(x);
  // keep open decisions, forget very old letters
  if (g.inbox.length > 60) {
    const last = [...g.inbox].reverse().find((q) => !q.opts || q.done);
    if (last) g.inbox = g.inbox.filter((q) => q !== last);
  }
  return x;
}
export function news(g: Game, sec: Headline['sec'], t: string, b: string, o: { co?: string; big?: boolean } = {}) {
  g.news.unshift({ sec, t, b, w: g.week, ...o });
  if (g.news.length > 48) g.news.pop();
}
export const someone = (g: Game) => ({ from: pick(g, STAFFERS), face: ri(g, 0, 1e6) });
/** The letter has been opened. */
export function readLetter(g: Game, id: string) {
  const m = g.inbox.find((x) => x.id === id);
  if (m) m.read = true;
}
/** Letters that still wait for an answer. */
export const waiting = (g: Game) => g.inbox.filter((m) => m.opts && !m.done);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const FIRST_YEAR = 2027;
/** The calendar of the game: 52 weeks a year, starting in January. */
export function dateOf(week: number) {
  const w = ((week % 52) + 52) % 52;
  const m = Math.min(11, Math.floor((w * 12) / 52));
  const year = FIRST_YEAR + Math.floor(week / 52);
  const first = Math.ceil((m * 52) / 12);
  const month = MONTHS[m];
  const nth = w - first + 1;
  return { year, month, m, nth, short: `${month.slice(0, 3)} ${year}`, long: `${month} ${year}, week ${nth}` };
}
export const weeks = (n: number) => `${n} ${n === 1 ? 'week' : 'weeks'}`;
/** How long something takes to pay for itself: 8 weeks, 45 weeks, 2.5 years */
export const payback = (w: number) => (w < 20 ? weeks(Math.max(1, Math.round(w))) : w < 80 ? `${Math.round(w / 5) * 5} weeks` : `${(w / 52).toFixed(1).replace('.0', '')} years`);
export const people = (n: number) => Math.round(n).toLocaleString('en-US');
/** $5.30 */
export const cents = (v: number) => `${v < 0 ? '−' : ''}$${Math.abs(v).toFixed(2)}`;
