/** Who owns whom. Ownership is a tree of shareholdings; more than half of the votes means control. */
import type { Company, Game } from './types';

export const YOU = 'you';
export const MARKET = 'mkt';

export const stake = (c: Company, holder: string) => (c.holders[holder] ?? 0) / c.shares;

/** The person or company at the top that decides, or null when nobody has a majority. */
export function bossOf(g: Game, id: string, depth = 0): string | null {
  const c = g.cos[id];
  if (!c || depth > 8) return null;
  const tally: Record<string, number> = {};
  for (const h in c.holders) {
    if (h === MARKET) continue;
    const up = g.cos[h] ? (bossOf(g, h, depth + 1) ?? h) : h;
    tally[up] = (tally[up] ?? 0) + c.holders[h];
  }
  for (const h in tally) if (tally[h] > c.shares * 0.5) return h;
  return null;
}
export const yours = (g: Game, id: string) => bossOf(g, id) === YOU;

/** Votes that a holder commands, directly and through companies it controls. */
export function votes(g: Game, holder: string, id: string): number {
  const c = g.cos[id];
  if (!c) return 0;
  let n = 0;
  for (const h in c.holders) {
    if (h === holder) n += c.holders[h];
    else if (g.cos[h] && bossOf(g, h) === holder) n += c.holders[h];
  }
  return n / c.shares;
}
/** Economic interest: what share of each dollar of profit finally belongs to the holder. */
export function interest(g: Game, holder: string, id: string, depth = 0): number {
  const c = g.cos[id];
  if (!c || depth > 8) return 0;
  let n = 0;
  for (const h in c.holders) {
    if (h === holder) n += c.holders[h] / c.shares;
    else if (g.cos[h]) n += (c.holders[h] / c.shares) * interest(g, holder, h, depth + 1);
  }
  return n;
}
/** Would holding shares of `id` create a circle? */
export function wouldLoop(g: Game, holder: string, id: string, depth = 0): boolean {
  if (holder === id) return true;
  const c = g.cos[holder];
  if (!c || depth > 8) return false;
  for (const h in c.holders) if (g.cos[h] && wouldLoop(g, h, id, depth + 1)) return true;
  return false;
}
export const live = (g: Game): Company[] => g.order.map((i) => g.cos[i]).filter((c) => c && !c.dead);
export const mine = (g: Game): Company[] => live(g).filter((c) => yours(g, c.id));
/** Companies that stand directly under a holder, largest stake first. */
export function childrenOf(g: Game, holder: string): Company[] {
  return live(g)
    .filter((c) => (c.holders[holder] ?? 0) > 0)
    .sort((a, b) => stake(b, holder) - stake(a, holder));
}
export function group(g: Game, id: string): Company[] {
  const b = bossOf(g, id) ?? id;
  return live(g).filter((c) => c.id === id || c.id === b || bossOf(g, c.id) === b);
}
