/** Addresses that belong to somebody else when the game begins and come free over the years. So no two careers start with the same map. */
import { AREAS, SITE, SITES } from '../city/grid';
import { crowd } from './eval';
import { live } from './own';
import { chance, pick, ri } from './rng';
import { news } from './say';
import type { Game } from './types';

/** The part of the free addresses of a kind that is let at first. */
const LET: Record<string, number> = { shop: 0.38, lot: 0.28, garage: 0.28 };
const key = (site: string) => `keep_${site}`;
/** Somebody small is in there, with a lease that ends one day. */
export const letNow = (g: Game, site: string) => (g.flags[key(site)] ?? -1) > g.week;

export function letOut(g: Game) {
  const taken = new Set(live(g).flatMap((c) => c.units.map((u) => u.site)));
  for (const s of SITES) if (LET[s.kind] && !taken.has(s.id) && chance(g, LET[s.kind])) g.flags[key(s.id)] = ri(g, 9, 150);
}
/** Nobody has to wait for this one. */
export const free = (g: Game, site: string) => {
  delete g.flags[key(site)];
};

const LEFT: Record<string, [string, string][]> = {
  shop: [
    ['The locksmith is out', 'He locked himself out of the business, his words. {site} is for lease.'],
    ['Last shoe repaired', 'The cobbler at {site} moves in with his daughter. The landlord wants somebody with a counter.'],
    ['No more videos', 'The last video store of {area} gives up. Its shelves are free, {site} is too.'],
    ['Travel agency books one way', 'It was the owner who left. {site} is empty and has good windows.'],
    ['A tailor hangs it up', 'Forty years, two million buttons. {site} looks for somebody younger.'],
    ['The candle shop burned out', 'Only in the business sense. {site} is for lease and smells of vanilla.'],
    ['Stationery store out of paper', 'It printed the closing notice elsewhere. {site} is free again.'],
    ['The dry cleaner folds', 'Neatly, along the crease. A new sign hangs at {site}.'],
  ],
  lot: [
    ['A parking lot wants to be more', 'The owner of {site} is tired of cars. The land is for sale.'],
    ['Old warehouse comes down', 'Behind the fence at {site} there is suddenly a lot of sky. And a phone number.'],
    ['Three brothers agree', 'It took them nine years. The lot at {site} is for sale.'],
  ],
  garage: [
    ['The movers have moved', 'Their yard at {site} is empty. It fits cabs better than sofas anyway.'],
    ['Bus company takes the last bus', 'The hall at {site} has pits, lifts and no tenant.'],
    ['A yard without trucks', 'The bakery now delivers by bicycle. {site} is for lease.'],
  ],
};
/** More people pass here than at most addresses of its kind. */
export const strong = (site: string) => {
  const all = SITES.filter((s) => s.kind === SITE[site].kind).map((s) => crowd(s.id)).sort((a, b) => a - b);
  return crowd(site) >= all[Math.floor(all.length * 0.62)];
};
/** Leases that end this week. */
export function comeFree(g: Game): string[] {
  const now = SITES.filter((s) => g.flags[key(s.id)] === g.week);
  for (const s of now) {
    free(g, s.id);
    const [t, b] = pick(g, LEFT[s.kind] ?? LEFT.shop);
    news(g, 'city', t, b.replace('{site}', SITE[s.id].name).replace('{area}', AREAS[s.area].name));
  }
  return now.map((s) => s.id);
}
