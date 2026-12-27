/** The city's economy, the weather and what is on in New York. */
import { AREAS } from '../city/grid';
import type { AreaId } from '../city/grid';
import { live } from './own';
import { chance, clamp, gauss, pick, ri, rnd } from './rng';
import type { Eco, Game, Weather } from './types';

type Phase = Eco['phase'];
const PHASES: Record<Phase, { next: Phase; len: [number, number]; conf: number; rate: number; bull: number }> = {
  growth: { next: 'boom', len: [45, 95], conf: 1.01, rate: 0.045, bull: 0.03 },
  boom: { next: 'slowdown', len: [22, 48], conf: 1.1, rate: 0.061, bull: 0.15 },
  slowdown: { next: 'recession', len: [9, 20], conf: 0.95, rate: 0.057, bull: -0.05 },
  recession: { next: 'recovery', len: [18, 38], conf: 0.83, rate: 0.026, bull: -0.24 },
  recovery: { next: 'growth', len: [20, 36], conf: 0.97, rate: 0.031, bull: -0.04 },
};
export const PHASE_NAMES: Record<Phase, string> = { growth: 'Steady growth', boom: 'Boom', slowdown: 'Slowdown', recession: 'Recession', recovery: 'Recovery' };
export const PHASE_NOTES: Record<Phase, string> = {
  growth: 'People spend about as much as usual.', boom: 'People spend freely. Loans and rents get dearer.', slowdown: 'People start to look at prices.',
  recession: 'People save. Companies and shares are cheap.', recovery: 'Money is cheap and guests come back.',
};
const wander = (g: Game, v: number, aim: number, back: number, noise: number, lo: number, hi: number) => clamp(v + (aim - v) * back + gauss(g) * noise, lo, hi);

/** One week of the economy. Returns the new phase when it has just changed. */
export function ecoWeek(g: Game): Phase | null {
  const e = g.eco;
  let changed: Phase | null = null;
  if (--e.left <= 0) {
    // a slowdown does not always end in a recession
    e.phase = e.phase === 'slowdown' && chance(g, 0.35) ? 'growth' : PHASES[e.phase].next;
    e.left = ri(g, ...PHASES[e.phase].len);
    changed = e.phase;
  }
  const p = PHASES[e.phase];
  e.conf = wander(g, e.conf, p.conf, 0.07, 0.004, 0.72, 1.16);
  e.rate = wander(g, e.rate, p.rate, 0.05, 0.0005, 0.012, 0.085);
  e.bull = wander(g, e.bull, p.bull, 0.05, 0.013, -0.5, 0.4);
  e.fuel = wander(g, e.fuel, 1 + (e.conf - 1) * 0.6, 0.025, 0.028, 0.6, 1.7);
  e.beans = wander(g, e.beans, 1, 0.025, 0.02, 0.7, 1.55);
  e.tour = wander(g, e.tour, 1 + (e.conf - 1) * 0.6, 0.06, 0.011, 0.72, 1.25);
  e.permit = Math.round(clamp(e.permit * (1 + (e.conf - 1) * 0.02 + gauss(g) * 0.011 + (36e3 - e.permit) * 1e-7), 16e3, 90e3) / 100) * 100;
  return changed;
}
export function weatherFor(g: Game, week: number): Weather {
  const w = week % 52;
  const x = rnd(g);
  const cold = w < 10 || w > 48;
  const warm = w > 20 && w < 37;
  const t: [Weather, number][] = cold ? [['snow', 0.3], ['rain', 0.14], ['cloud', 0.28]] : warm ? [['rain', 0.17], ['cloud', 0.2]] : [['rain', 0.27], ['cloud', 0.31]];
  let s = 0;
  for (const [k, p] of t) {
    s += p;
    if (x < s) return k;
  }
  return 'clear';
}

export interface CityEvent {
  id: string;
  /** weeks of the year when it can happen */
  from: number;
  to: number;
  areas: AreaId[];
  v: number;
  weeks: number;
  label: string;
  head: string;
  body: string;
}
const E = (id: string, from: number, to: number, areas: AreaId[], v: number, weeks: number, label: string, head: string, body: string): CityEvent => ({ id, from, to, areas, v, weeks, label, head, body });
export const CITY_EVENTS: CityEvent[] = [
  E('fashion1', 5, 7, ['chelsea', 'soho'], 0.22, 1, 'Fashion week', 'Fashion week takes over Chelsea', 'Six hundred models, four thousand photographers, one shared phone charger. Cafés and hotels nearby are full.'),
  E('fashion2', 35, 37, ['soho', 'tribeca'], 0.22, 1, 'Fashion week', 'Fashion week returns to SoHo', 'Everybody wears black and nobody has eaten since Tuesday.'),
  E('parade', 9, 11, ['midtown', 'ues'], 0.18, 1, 'Spring parade', 'A parade up Fifth Avenue', 'Two hundred bands. Bring earplugs or bring a trumpet.'),
  E('blossom', 14, 17, ['ues', 'uws'], 0.16, 3, 'Cherry blossom', 'The park turns pink', 'Visitors stand under the same eleven trees to take the same photo.'),
  E('street', 19, 24, ['les', 'evillage', 'village'], 0.18, 2, 'Street food festival', 'Downtown smells like dumplings', 'Three hundred stalls between Houston and 14th Street.'),
  E('music', 24, 30, ['willy', 'evillage'], 0.22, 2, 'Summer stages', 'Loud summer on the waterfront', 'Free concerts every evening, weather and neighbours permitting.'),
  E('fire', 26, 27, ['dumbo', 'willy', 'fidi'], 0.24, 1, 'Fireworks', 'Fireworks over the bridge', 'Three million people will look in the same direction for twenty minutes.'),
  E('film', 38, 42, ['ues', 'uws', 'lic'], 0.12, 2, 'Film shoot', 'Hollywood closes four blocks', 'Trailers from corner to corner, and every extra needs a coffee.'),
  E('un', 37, 39, ['midtown', 'times'], 0.2, 1, 'World summit', 'Heads of state fill Midtown', 'A hundred motorcades, no parking and not a free hotel room.'),
  E('run', 43, 45, ['ues', 'willy', 'harlem', 'lic'], 0.18, 1, 'City marathon', 'Fifty thousand runners', 'They sleep here, eat here and take a cab home afterwards.'),
  E('lights', 47, 51, ['midtown', 'times', 'soho'], 0.2, 4, 'Holiday windows', 'The big tree is lit', 'Shoppers from everywhere, hot chocolate from everywhere else.'),
  E('expo', 12, 20, ['hudson', 'hells'], 0.17, 1, 'Trade fair', 'Sixty thousand badges', 'The fair on the West Side fills hotels as far as the bridge.'),
  E('games', 39, 43, ['harlem', 'flatiron', 'chelsea'], 0.16, 2, 'Championship games', 'The city holds its breath', 'The home team made the finals. Bars are full, offices are not.'),
  E('gallery', 28, 34, ['chelsea', 'tribeca', 'les'], 0.14, 2, 'Gallery nights', 'Free wine at forty galleries', 'Some people even look at the paintings.'),
  E('dig', 1, 50, ['village', 'soho', 'tribeca', 'willy', 'lic', 'flatiron', 'hells'], -0.2, 5, 'Road works', 'The street is open. Wide open.', 'A water main from 1908 gave up. Expect noise, dust and detours for five weeks.'),
  E('block', 3, 48, ['harlem', 'uws', 'willy', 'dumbo', 'les'], 0.12, 2, 'Block parties', 'Whole blocks move outside', 'Grills on the sidewalk and a sound system older than the DJ.'),
];
/** Decide what is on. Events are announced one week ahead by the newspaper and shown on the map. */
export function cityWeek(g: Game): CityEvent | null {
  for (const a in g.buzz) if ((g.buzz[a as AreaId]?.until ?? 0) < g.week) delete g.buzz[a as AreaId];
  const w = g.week % 52;
  if (g.week < 3 || !chance(g, 0.2)) return null;
  const can = CITY_EVENTS.filter((e) => w >= e.from && w <= e.to && (g.flags[`city_${e.id}`] ?? -99) < g.week - 40);
  if (!can.length) return null;
  const e = pick(g, can);
  const area = pick(g, e.areas.filter((a) => AREAS[a]));
  if (!area || g.buzz[area]) return null;
  g.flags[`city_${e.id}`] = g.week;
  g.buzz[area] = { v: e.v * (0.85 + rnd(g) * 0.4), until: g.week + e.weeks, label: e.label };
  return e;
}
/** The fund holds a slice of every listed company. */
export function fundWeek(g: Game, before: Map<string, number>) {
  let a = 0;
  let b = 0;
  for (const c of live(g)) {
    const was = before.get(c.id);
    if (c.listed === null || !was) continue;
    a += was;
    b += c.price * c.shares;
  }
  if (a > 0) g.eco.fund *= clamp((b / a) * 1.0004, 0.8, 1.2);
  g.eco.fundPx.push(Number(g.eco.fund.toPrecision(5)));
  if (g.eco.fundPx.length > 160) g.eco.fundPx.shift();
}
