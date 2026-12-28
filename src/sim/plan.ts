/** The first look at an address: the plan that lies on the table, and what it would come to. */
import type { Glyph } from '../data/glyphs';
import { rentFor } from './actions';
import { quote } from './core';
import { draft, freeSites, trim } from './delegate';
import { outlook } from './forecast';
import { newCompany } from './make';
import { mine, YOU } from './own';
import { money, payback } from './say';
import type { Company, Game, Industry, Unit } from './types';

/** Your company that would open a place of this kind: the one you look at, or the first. */
export function firmFor(g: Game, kind: Industry): Company | undefined {
  const all = mine(g).filter((c) => c.sector === kind && !c.ext);
  return all.find((c) => c.id === g.focus) ?? all[0];
}
/** A sensible plan for an address, cut to the money that is there. Does not touch the dice of the game. */
export function firstPlan(g: Game, c: Company, site: string, kind: Industry): Unit {
  const u = draft({ ...g }, c, site, kind, 'classic');
  u.rent = rentFor(g, site);
  return trim(g, c, u, c.books.cash);
}
export interface Glance {
  mood: 'good' | 'info' | 'bad';
  t: string;
  /** weeks until the money is back, 0 when it never is */
  back: number;
}
const NOUN: Record<Industry, [string, string, string]> = { coffee: ['café', 'cafés', 'people walk by'], hotel: ['hotel', 'hotels', 'travellers come here'], taxi: ['depot', 'depots', 'rides start here'], airline: ['airline', 'airlines', 'people fly'] };
/** A company that does not exist yet, and a copy of the world in which it does. */
function imagine(g: Game, kind: Industry, cash: number): { c: Company; w: Game } {
  const c = newCompany({ id: 'new', name: '', sector: kind, color: 0, glyph: 'star' as Glyph, tick: 'NEW' }, g.week, 1, { [YOU]: 1 });
  c.books.cash = cash;
  return { c, w: { ...g, cos: { ...g.cos, new: c } } };
}
/** Weeks after which a plain place should have earned its money back to count as promising. */
const SOON = (kind: Industry) => (kind === 'hotel' ? 260 : 130);
/** What a plain place would bring here, in one sentence and before anybody plans it. Also for a kind of company that you do not have yet. */
export function glance(g: Game, site: string, kind: Industry, own?: Company): Glance {
  const { c, w } = own ? { c: own, w: { ...g } } : imagine(g, kind, 1e9);
  const u = firstPlan(w, c, site, kind);
  const cost = quote(g, site, kind, u.cfg, g.eco.permit).total;
  const o = outlook(w, c, u);
  const p = (o.lo + o.hi) / 2;
  const [one, many, few] = NOUN[kind];
  if (p <= 0) {
    const crowded = (o.e.why.find((x) => x.label === 'Rivals nearby')?.v ?? 0) < -0.2;
    const why = o.e.cost.rent > o.e.rev * 0.24 ? 'The rent eats it up.' : crowded ? `Too many ${many} share the guests.` : `Too few ${few}.`;
    return { mood: 'bad', back: 0, t: `A plain ${one} would lose money here. ${why}` };
  }
  const back = cost / p;
  if (back > 52 * 12) return { mood: 'bad', back, t: `A plain ${one} would only just get by here.` };
  return { mood: back < SOON(kind) ? 'good' : 'info', back, t: `A plain ${one} costs ${money(cost)} here and earns it back in about ${payback(back)}.` };
}

// ---------- how much a new company needs ----------
/** The smallest sum that is usually enough for a first place that earns money. */
export const FROM: Record<Industry, number> = { coffee: 100e3, taxi: 250e3, hotel: 900e3, airline: 1.8e6 };
const SPOTS: Record<Industry, [string, string, string]> = { coffee: ['café', 'free shop', 'free shops'], taxi: ['depot', 'free garage', 'free garages'], hotel: ['hotel', 'free lot', 'free lots'], airline: ['airline', '', ''] };
export interface Reach {
  /** addresses that this money can open, and those of them that should pay off */
  can: number;
  good: number;
  t: string;
}
/** What a new company could do with a sum of money today. */
export function reach(g: Game, kind: Industry, cash: number): Reach {
  const { c, w } = imagine(g, kind, cash);
  const list = kind === 'airline' ? ['jfk'] : freeSites(g, kind).map((s) => s.id);
  let can = 0;
  let good = 0;
  for (const site of list) {
    const u = firstPlan(w, c, site, kind);
    const cost = quote(g, site, kind, u.cfg, g.eco.permit).total;
    if (cost > cash) continue;
    can++;
    const o = outlook(w, c, u);
    if (cost / Math.max(1, (o.lo + o.hi) / 2) < SOON(kind)) good++;
  }
  const [one, spot, spots] = SPOTS[kind];
  if (!list.length) return { can, good, t: `There is no ${spot} in the city at the moment.` };
  if (!can) return { can, good, t: `Not enough for ${kind === 'airline' ? 'an' : 'a first'} ${one}. That takes about ${money(Math.max(FROM[kind] * 1.2, cash * 1.1))}.` };
  if (kind === 'airline') return { can, good, t: `Enough for the licence, a gate and a first aircraft.${good ? '' : ' Tickets are cheap at the moment, so it would earn little.'}` };
  const all = `Enough for ${can === list.length ? (can === 1 ? `the only ${spot}` : `each of the ${can} ${spots}`) : `${can} of the ${list.length} ${spots}`}`;
  return { can, good, t: good ? `${all}. ${good === can ? (can === 1 ? 'It should pay off.' : 'They should all pay off.') : `${good === 1 ? 'One of them looks' : `${good} of them look`} promising.`}` : `${all}, but ${can === 1 ? 'it does not look' : 'none of them looks'} promising.` };
}
