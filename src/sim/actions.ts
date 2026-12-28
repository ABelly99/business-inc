/** Everything the player can do. Each function checks, changes the game and returns null, or says why not. */
import { AREAS, SITE, SITES } from '../city/grid';
import { flightsOf, freshRoute, replan, startStaff } from './auto';
import { homeIndex, mortgageLeft } from './bank';
import { avg, book, closeUnit, DEPOSIT, equipCost, exitValue, openUnit, quote, refitCost, TRAINING, uid } from './core';
import { HOME, ITEM, PROJECT } from './data/life';
import { AMENITY, brews, CAR, FLOOR, FOCUS, PLANE, STARS } from './data/offers';
import { boardCap } from './letters';
import { airNeed, amenSlots, around, carsOf, floor, GATE_FLIGHTS, GATE_RENT, hotelNeed, menuSlots, reaches } from './eval';
import { logCo, renovate, renovateCost, say, takenSites } from './delegate';
import { gainXp } from './goals';
import { addCompany, newCompany } from './make';
import { checkControl, fair, founderShares, newId, payDividend, perShare, purse, spare } from './market';
import { stake, YOU, yours } from './own';
import { clamp, pick } from './rng';
import { free, letNow } from './streets';
import { homePrice, itemValue } from './wealth';
import type { AirCfg, Company, Game, HotelCfg, Industry, Lvl, Role, Sector, Stance, Unit, UnitOf } from './types';
import type { Glyph } from '../data/glyphs';

type Res = string | null;
const POOR = 'Not enough cash';
const has = (c: Company, x: number) => c.books.cash >= x - 0.5;
const fixed = (c: Company, u: Unit | null, x: number) => {
  book.buy(c, 'fixed', x);
  if (u) {
    u.book += x;
    u.spent += x;
  }
};

// ---------- companies ----------
export interface Look {
  name: string;
  color: number;
  glyph: Glyph;
}
export const MIN_FOUND = 5000;
export function found(g: Game, who: string, look: Look, sector: Sector, x: number): Company | string {
  const name = look.name.trim();
  if (name.length < 2) return 'Give it a name';
  if (Object.values(g.cos).some((c) => !c.dead && c.name.toLowerCase() === name.toLowerCase())) return 'This name is taken';
  if (x < MIN_FOUND) return 'A company needs at least $5,000';
  if (purse(g, who) < x) return POOR;
  const n = founderShares(x);
  const tick = name.toUpperCase().replace(/[^A-Z]/g, '').padEnd(3, 'X').slice(0, 3);
  const c = addCompany(g, newCompany({ id: newId(g), name, sector, color: look.color, glyph: look.glyph, tick }, g.week, n, { [who]: n }));
  if (who === YOU) {
    g.you.cash -= x;
    g.you.cost[c.id] = x;
  } else book.stakeBuy(g.cos[who], c.id, x);
  book.issue(c, x);
  c.price = x / n;
  c.log.push({ w: g.week, t: 'Founded by you', by: '' });
  g.focus = c.id;
  return c;
}
export function rebrand(g: Game, c: Company, look: Look): Res {
  const name = look.name.trim();
  if (name.length < 2) return 'Give it a name';
  if (Object.values(g.cos).some((x) => x !== c && !x.dead && x.name.toLowerCase() === name.toLowerCase())) return 'This name is taken';
  const cost = c.units.length > 1 ? c.units.length * 1500 : 0;
  if (!has(c, cost)) return POOR;
  if (cost) book.expense(c, 'other', cost);
  Object.assign(c, { name, color: look.color, glyph: look.glyph });
  return null;
}

// ---------- locations ----------
export const deal = (g: Game, site: string) => (g.flags[`deal_${site}`] ?? -1) >= g.week;
/** Rent that the landlord asks from you today. */
export const rentFor = (g: Game, site: string) => (SITE[site].kind === 'lot' ? 0 : SITE[site].price * (deal(g, site) ? 0.8 : 1) * (g.you.perks.includes('lease') ? 0.9 : 1));
export const billFor = (g: Game, c: Company, u: Unit) => quote(g, u.site, u.kind, u.cfg, g.eco.permit, around(g, c, u).perks);
export function openLocation(g: Game, c: Company, u: Unit): Res {
  if (c.sector !== u.kind) return `${c.name} does not run this kind of business`;
  if (u.kind !== 'airline' && takenSites(g).has(u.site)) return 'Somebody else is already there';
  if (letNow(g, u.site)) return 'Somebody still has a lease here';
  if (u.kind === 'airline' && c.units.length) return 'The airline already has its base';
  const q = billFor(g, c, u);
  if (!has(c, q.total)) return POOR;
  u.id = uid(g, 'u');
  if (u.kind === 'airline') u.cfg.planes = u.cfg.planes.map((p) => ({ ...p, id: uid(g, 'a') }));
  u.co = c.id;
  u.rent = rentFor(g, u.site);
  openUnit(g, c, u, around(g, c, u).perks);
  g.stats.opened++;
  logCo(g, c, `Opening at ${SITE[u.site].name}`);
  return null;
}
export function sellLocation(g: Game, c: Company, u: Unit): number {
  const got = closeUnit(g, c, u);
  g.stats.closed++;
  logCo(g, c, `Closed ${SITE[u.site].name}`);
  return got;
}
export { exitValue };

export const remodelCost = (u: Unit, level: number, style: string) => (u.kind === 'coffee' ? refitCost(u.site, u.cfg.level, u.cfg.style, level, style) : 0);
export function remodel(c: Company, u: Unit, level: number, style: string): Res {
  if (u.kind !== 'coffee') return 'Only cafés';
  const x = remodelCost(u, level, style);
  if (!has(c, x)) return POOR;
  fixed(c, u, x);
  u.cfg.level = level;
  u.cfg.style = style;
  u.cond = 1;
  return null;
}
export const machineCost = (u: Unit, n: number) => (u.kind === 'coffee' ? Math.max(0, equipCost(n) - equipCost(u.cfg.equip) * 0.4) : 0);
export function buyMachine(c: Company, u: Unit, n: number): Res {
  if (u.kind !== 'coffee') return 'Only cafés';
  const x = machineCost(u, n);
  if (!has(c, x)) return POOR;
  if (x) fixed(c, u, x);
  u.cfg.equip = n;
  return null;
}
export function toggleMenu(u: Unit, id: string): Res {
  if (u.kind !== 'coffee') return 'Only cafés';
  const m = u.cfg.menu;
  if (m.includes(id)) {
    if (m.length <= 2) return 'Keep at least two things on the menu';
    const rest = m.filter((x) => x !== id);
    if (!brews(rest)) return 'A café without coffee? Keep one of the two';
    u.cfg.menu = rest;
  } else {
    if (m.length >= menuSlots(SITE[u.site].size)) return 'The counter is full. Take something off first.';
    u.cfg.menu = [...m, id];
  }
  return null;
}
export function buyAmenity(c: Company, u: Unit, id: string): Res {
  if (u.kind !== 'hotel') return 'Only hotels';
  if (u.cfg.amen.includes(id)) return 'Already there';
  if (u.cfg.amen.length >= amenSlots(u.cfg.rooms)) return 'No space left in the building';
  if (AMENITY[id].star > u.cfg.star) return `Needs a ${AMENITY[id].star}-star house`;
  if (!has(c, AMENITY[id].cost)) return POOR;
  fixed(c, u, AMENITY[id].cost);
  u.cfg.amen = [...u.cfg.amen, id];
  return null;
}
export function dropAmenity(u: Unit, id: string): Res {
  if (u.kind === 'hotel') u.cfg.amen = u.cfg.amen.filter((x) => x !== id);
  return null;
}
export const restarCost = (u: UnitOf<'hotel'>, star: number) => Math.round(u.cfg.rooms * Math.max(4000, STARS[star].build - STARS[u.cfg.star].build * 0.6));
export function restar(c: Company, u: Unit, star: number): Res {
  if (u.kind !== 'hotel') return 'Only hotels';
  const x = restarCost(u, star);
  if (!has(c, x)) return POOR;
  fixed(c, u, x);
  const k = STARS[star].ref / STARS[u.cfg.star].ref;
  const team = u.staff.n / hotelNeed(c, u);
  u.cfg.star = star;
  u.staff.n = Math.max(u.staff.n, Math.round(team * hotelNeed(c, u)));
  u.cfg.rate = Math.round((u.cfg.rate * k) / 5) * 5;
  u.cfg.amen = u.cfg.amen.filter((a) => AMENITY[a].star <= star);
  u.cond = 1;
  return null;
}
export const roomCost = (u: UnitOf<'hotel'>, n: number) => Math.round(n * STARS[u.cfg.star].build * (0.85 + 0.15 * AREAS[SITE[u.site].area].rent));
export function addRooms(c: Company, u: Unit, n: number): Res {
  if (u.kind !== 'hotel') return 'Only hotels';
  if (u.cfg.rooms + n > SITE[u.site].size) return 'The lot is full';
  const x = roomCost(u, n);
  if (!has(c, x)) return POOR;
  fixed(c, u, x);
  const team = u.staff.n / hotelNeed(c, u);
  u.cfg.rooms += n;
  u.staff.n = Math.max(u.staff.n, Math.round(team * hotelNeed(c, u)));
  return null;
}
export const carCost = (g: Game, c: Company, u: Unit, m: string, n: number) => n * (CAR[m].price * (around(g, c, u).perks.has('cars') ? 0.88 : 1) + g.eco.permit);
export function buyCars(g: Game, c: Company, u: Unit, m: string, n: number): Res {
  if (u.kind !== 'taxi') return 'Only depots';
  if (carsOf(u) + n > SITE[u.site].size) return 'The garage is full';
  const x = carCost(g, c, u, m, n);
  if (!has(c, x)) return POOR;
  book.buy(c, 'permits', n * g.eco.permit);
  fixed(c, u, x - n * g.eco.permit);
  u.cfg.fleet = { ...u.cfg.fleet, [m]: (u.cfg.fleet[m] ?? 0) + n };
  u.staff.n = Math.max(u.staff.n, startStaff(g, c, u));
  return null;
}
export const carSale = (g: Game, u: Unit, m: string, n: number) => Math.round(n * (CAR[m].price * 0.45 * u.cond + g.eco.permit * 0.96));
export function sellCars(g: Game, c: Company, u: Unit, m: string, n: number): Res {
  if (u.kind !== 'taxi' || (u.cfg.fleet[m] ?? 0) < n) return 'Not that many cars';
  if (carsOf(u) - n < 1) return 'Keep at least one car';
  const all = Math.max(n, c.units.reduce((t, x) => t + (x.kind === 'taxi' ? carsOf(x) : 0), 0));
  const was = (u.book * n) / carsOf(u);
  book.sell(c, 'permits', (c.books.permits * n) / all, n * g.eco.permit * 0.96);
  book.sell(c, 'fixed', was, n * CAR[m].price * 0.45 * u.cond);
  u.book -= was;
  u.cfg.fleet = { ...u.cfg.fleet, [m]: u.cfg.fleet[m] - n };
  if (!u.cfg.fleet[m]) delete u.cfg.fleet[m];
  return null;
}

// ---------- airline ----------
export const leaseCost = (t: string) => PLANE[t].lease * DEPOSIT + TRAINING;
export function leasePlane(g: Game, c: Company, u: Unit, t: string): Res {
  if (u.kind !== 'airline') return 'Only airlines';
  if (!has(c, leaseCost(t))) return POOR;
  book.buy(c, 'deposits', PLANE[t].lease * DEPOSIT);
  fixed(c, u, TRAINING);
  u.cfg.planes = [...u.cfg.planes, { id: uid(g, 'a'), t, own: false, cond: 1 }];
  return null;
}
export function buyPlane(g: Game, c: Company, u: Unit, t: string): Res {
  if (u.kind !== 'airline') return 'Only airlines';
  if (!has(c, PLANE[t].price + TRAINING)) return POOR;
  fixed(c, u, PLANE[t].price + TRAINING);
  u.cfg.planes = [...u.cfg.planes, { id: uid(g, 'a'), t, own: true, cond: 1 }];
  return null;
}
export const planeExit = (u: UnitOf<'airline'>, id: string) => {
  const p = u.cfg.planes.find((x) => x.id === id);
  if (!p) return 0;
  return Math.round(p.own ? PLANE[p.t].price * 0.78 * (0.6 + 0.4 * p.cond) : PLANE[p.t].lease * (DEPOSIT - 5));
};
export function dropPlane(c: Company, u: Unit, id: string): Res {
  if (u.kind !== 'airline') return 'Only airlines';
  const p = u.cfg.planes.find((x) => x.id === id);
  if (!p) return 'No such aircraft';
  if (u.cfg.planes.length < 2) return 'An airline needs an aircraft';
  const x = planeExit(u, id);
  if (p.own) {
    const was = Math.min(u.book, PLANE[p.t].price * 0.8);
    book.sell(c, 'fixed', was, x);
    u.book -= was;
  } else book.sell(c, 'deposits', Math.min(c.books.deposits, PLANE[p.t].lease * DEPOSIT), x);
  u.cfg.planes = u.cfg.planes.filter((q) => q.id !== id);
  for (const r in u.cfg.routes) if (!u.cfg.planes.some((q) => q.t === u.cfg.routes[r].t)) delete u.cfg.routes[r];
  return null;
}
const crewUp = (u: UnitOf<'airline'>) => {
  u.staff.n = Math.max(u.staff.n, Math.round(airNeed(flightsOf(u), flightsOf(u) * 200)));
};
export function openRoute(g: Game, u: Unit, city: string, t: string, n: number, fare: number): Res {
  if (u.kind !== 'airline') return 'Only airlines';
  if (!reaches(t, city)) return 'Out of range';
  if (n < 1) return 'At least one flight a week';
  u.cfg.routes = { ...u.cfg.routes, [city]: { ...freshRoute(g, t, n), fare } };
  crewUp(u);
  return null;
}
export function setRoute(u: Unit, city: string, p: { n?: number; fare?: number; t?: string }): Res {
  if (u.kind !== 'airline' || !u.cfg.routes[city]) return 'No such route';
  u.cfg.routes = { ...u.cfg.routes, [city]: { ...u.cfg.routes[city], ...p } };
  crewUp(u);
  return null;
}
export function dropRoute(u: Unit, city: string): Res {
  if (u.kind !== 'airline') return 'Only airlines';
  const r = { ...u.cfg.routes };
  delete r[city];
  u.cfg.routes = r;
  return null;
}
export const gatesNeeded = (u: UnitOf<'airline'>) => Math.max(1, Math.ceil(flightsOf(u) / GATE_FLIGHTS));
export function setGates(c: Company, u: Unit, n: number): Res {
  if (u.kind !== 'airline') return 'Only airlines';
  const x = (n - u.cfg.gates) * GATE_RENT * 8;
  if (n < 1) return 'At least one gate';
  if (x > 0) {
    if (!has(c, x)) return POOR;
    book.buy(c, 'deposits', x);
  } else book.sell(c, 'deposits', Math.min(c.books.deposits, -x), Math.min(c.books.deposits, -x));
  (u.cfg as AirCfg).gates = n;
  return null;
}
export function fixUp(c: Company, u: Unit): Res {
  return renovate(c, u) ? null : POOR;
}
export { renovateCost };

// ---------- the sliders of a location ----------
/** Lowest value, highest value and step of every slider. */
export const LIMITS = {
  price: [0.6, 1.7, 0.02], beans: [0, 2, 1], hours: [0, 2, 1], rate: [50, 1400, 5], fare: [0.6, 1.9, 0.02], split: [0.3, 0.6, 0.01],
  lounge: [0, 3, 1], cabin: [0, 2, 1], staff: [1, 400, 1], wage: [0.75, 1.6, 0.05],
} as const;
export type Dial = keyof typeof LIMITS;
export function tune(u: Unit, k: Dial, v: number): Res {
  const [lo, hi, step] = LIMITS[k];
  if (!Number.isFinite(v)) return 'Not a number';
  const x = step >= 1 ? Math.round(clamp(v, lo, hi)) : Math.round(clamp(v, lo, hi) * 1000) / 1000;
  if (k === 'staff') u.staff.n = Math.round(x);
  else if (k === 'wage') u.staff.wage = x;
  else if (u.kind === 'coffee' && k === 'price') u.cfg.price = x;
  else if (u.kind === 'coffee' && k === 'beans') u.cfg.beans = x as 0 | 1 | 2;
  else if (u.kind === 'coffee' && k === 'hours') u.cfg.hours = x as 0 | 1 | 2;
  else if (u.kind === 'hotel' && k === 'rate') u.cfg.rate = Math.round(x);
  else if (u.kind === 'taxi' && k === 'fare') u.cfg.fare = x;
  else if (u.kind === 'taxi' && k === 'split') u.cfg.split = x;
  else if (u.kind === 'airline' && k === 'cabin') u.cfg.cabin = x as 0 | 1 | 2;
  else if (u.kind === 'airline' && k === 'lounge') u.cfg.lounge = x;
  else return 'Not here';
  return null;
}
export function setPromo(u: Unit, id: string, l: Lvl): Res {
  u.promo = { ...u.promo, [id]: l };
  return null;
}
export function setFocus(u: Unit, id: string): Res {
  if (u.kind !== 'taxi' || !FOCUS.some((f) => f.id === id)) return 'Not here';
  u.cfg.focus = id;
  return null;
}
export function setSurge(u: Unit, on: boolean): Res {
  if (u.kind !== 'taxi') return 'Not here';
  u.cfg.surge = on;
  return null;
}
/** What the manager should aim for, and whether they may change things at all. */
export function setAuto(u: Unit, on: boolean): Res {
  if (on && !u.mgr) return 'Nobody is there to take over';
  u.auto = on;
  return null;
}
export function setUnitStance(u: Unit, s: Stance): Res {
  u.stance = s;
  return null;
}

// ---------- the rules of a company ----------
export function setSalary(c: Company, x: number): Res {
  const top = boardCap(c);
  c.salary = clamp(Math.round(x / 50) * 50, 0, top);
  return x > top + 1 ? 'The board will not go higher' : null;
}
/** Share of the profit that is paid out every quarter. */
export function setPayout(c: Company, x: number): Res {
  c.payout = clamp(x, 0, 0.9);
  return null;
}
/** Money that your people may spend on growth without asking. */
export function setBudget(c: Company, x: number): Res {
  c.budget = Math.max(0, Math.round(x));
  return null;
}
export function setFree(c: Company, r: Role, on: boolean): Res {
  c.hq.free = { ...c.hq.free, [r]: on };
  return null;
}

// ---------- people ----------
export const signFee = (pay: number) => Math.round(pay);
export function hireManager(g: Game, c: Company, u: Unit, id: string): Res {
  const p = g.pool.find((x) => x.id === id);
  if (!p) return 'Somebody else hired them';
  if (!has(c, signFee(p.pay))) return POOR;
  book.expense(c, 'other', signFee(p.pay));
  g.pool = g.pool.filter((x) => x !== p);
  Object.assign(p, { since: g.week, seen: true, mood: 0.75, warn: 0 });
  u.mgr = p;
  u.auto = true;
  g.stats.hires++;
  say(g, u, `Hired ${p.name}`, '');
  return null;
}
export function fireManager(g: Game, c: Company, u: Unit): Res {
  if (!u.mgr) return null;
  book.expense(c, 'other', u.mgr.pay * 2);
  say(g, u, `Let ${u.mgr.name} go`, '');
  u.mgr = null;
  u.auto = false;
  u.staff.morale = clamp(u.staff.morale - 0.05, 0, 1);
  return null;
}
export function hireExec(g: Game, c: Company, id: string): Res {
  const p = g.heads.find((x) => x.id === id);
  if (!p) return 'Somebody else hired them';
  if (floor(c, 'exec') < 1) return 'Needs an executive floor';
  if (p.role === 'ceo' ? c.ceo : c.hq.exec[p.role]) return 'The job is taken';
  const fee = signFee(p.pay) * 2;
  if (!has(c, fee)) return POOR;
  book.expense(c, 'other', fee);
  g.heads = g.heads.filter((x) => x !== p);
  Object.assign(p, { since: g.week, seen: true, mood: 0.75, warn: 0 });
  if (p.role === 'ceo') {
    c.ceo = p;
    c.budget = Math.max(c.budget, 0);
  } else {
    c.hq.exec[p.role] = p;
    c.hq.free[p.role] = true;
  }
  g.stats.hires++;
  logCo(g, c, `Hired ${p.name}`);
  return null;
}
export function fireExec(g: Game, c: Company, r: Role): Res {
  const p = r === 'ceo' ? c.ceo : c.hq.exec[r];
  if (!p) return null;
  book.expense(c, 'other', p.pay * 4);
  if (r === 'ceo') c.ceo = null;
  else delete c.hq.exec[r];
  logCo(g, c, `Let ${p.name} go`);
  return null;
}
export function setPay(p: { pay: number }, x: number): Res {
  p.pay = Math.max(300, Math.round(x / 10) * 10);
  return null;
}
export function interview(g: Game, id: string): Res {
  const p = [...g.pool, ...g.heads].find((x) => x.id === id);
  if (!p) return 'They have found another job';
  if (g.you.time < 1) return 'No time left this week';
  g.you.time--;
  p.seen = true;
  return null;
}

// ---------- your own hours ----------
export interface Act {
  id: string;
  icon: Glyph;
  name: Record<Industry, string>;
  note: string;
}
export const ACTS: Act[] = [
  { id: 'shift', icon: 'hand-tap', name: { coffee: 'Work the counter', hotel: 'Stand at the front desk', taxi: 'Drive a shift', airline: 'Help at the gate' }, note: 'An extra pair of hands and better service this week' },
  { id: 'talk', icon: 'megaphone', name: { coffee: 'Hand out samples', hotel: 'Invite the neighbours', taxi: 'Give out your card', airline: 'Visit travel agents' }, note: 'More people know the place' },
  { id: 'train', icon: 'graduation-cap', name: { coffee: 'Train the team', hotel: 'Train the team', taxi: 'Train the drivers', airline: 'Train the crew' }, note: 'Skills and mood go up for good' },
  { id: 'haggle', icon: 'handshake', name: { coffee: 'Haggle with suppliers', hotel: 'Haggle with the laundry', taxi: 'Haggle over fuel', airline: 'Haggle over catering' }, note: 'Goods cost 6 % less for some weeks' },
  { id: 'tidy', icon: 'broom', name: { coffee: 'Paint and polish', hotel: 'Inspect every room', taxi: 'Wash the fleet', airline: 'Inspect the cabins' }, note: 'Better condition without a builder' },
];
export function act(g: Game, u: Unit, id: string): Res {
  if (u.build > 0) return 'It is not open yet';
  if (u.act.includes(id)) return 'Already done this week';
  if (g.you.time < 1) return 'No time left this week';
  g.you.time--;
  u.act.push(id);
  if (id === 'talk') u.aw = Math.min(1, u.aw + 0.075);
  if (id === 'train') {
    u.staff.skill = Math.min(1, u.staff.skill + 0.05);
    u.staff.morale = Math.min(1, u.staff.morale + 0.06);
  }
  if (id === 'tidy') u.cond = Math.min(1, u.cond + 0.09);
  if (id === 'haggle') {
    u.fx = u.fx.filter((f) => f.label !== 'You haggled');
    u.fx.push({ k: 'goods', v: 0.06, until: g.week + (g.you.perks.includes('haggle') ? 12 : 6), label: 'You haggled' });
  }
  gainXp(g, 4);
  return null;
}
/** An evening with the planners: the best timetable for the aircraft you have. */
export function rewrite(g: Game, c: Company, u: UnitOf<'airline'>): Res {
  if (g.you.time < 1) return 'No time left this week';
  if (!replan(g, c, u, 10)) return 'Nobody finds a better timetable for these aircraft';
  g.you.time--;
  gainXp(g, 4);
  return null;
}
/** Talk to the press, look for a cheap address, meet an owner or your banker. */
export function meet(g: Game, what: 'press' | 'scout' | 'owner' | 'bank', c: Company | null, arg = ''): string {
  if (g.you.time < 1) return 'No time left this week';
  g.you.time--;
  gainXp(g, 4);
  if (what === 'press' && c) {
    c.brand = clamp(c.brand + 0.02, 0, 1);
    return `A few lines about ${c.name} will run on Sunday.`;
  }
  if (what === 'bank' && c) {
    c.trust = clamp(c.trust + 0.06, 0, 1);
    return 'You had the soup. The banker trusts you a little more.';
  }
  if (what === 'owner' && g.people[arg]) {
    g.people[arg].view = clamp(g.people[arg].view + 0.25, -1, 1);
    return `${g.people[arg].name} enjoyed the afternoon.`;
  }
  const taken = takenSites(g);
  const can = SITES.filter((s) => (s.kind === 'shop' || s.kind === 'garage') && !taken.has(s.id) && !deal(g, s.id) && (!arg || s.area === arg));
  if (!can.length) return 'You walked for two hours and found nothing new.';
  const s = pick(g, can);
  g.flags[`deal_${s.id}`] = g.week + 5;
  g.flags[`eyes_${s.area}`] = g.week + 26;
  const early = letNow(g, s.id);
  free(g, s.id);
  return `${early ? `The tenant at ${s.name} wants out early. It is on your map now, with` : `The landlord of ${s.name} wants a quick deal:`} rent 20 % lower if you sign within five weeks. You also noted what the rivals nearby earn.`;
}

// ---------- head office ----------
export const slotsOf = (site: string) => Math.round(SITE[site].size / 11) + 2;
export const slotsUsed = (c: Company) => Object.values(c.hq.floors).reduce((a, b) => a + b, 0);
export const moveCost = (site: string) => 18e3 + SITE[site].size * 420;
export function moveHq(g: Game, c: Company, site: string): Res {
  if (takenSites(g).has(site)) return 'Somebody else is already there';
  if (slotsUsed(c) > slotsOf(site)) return 'Too small for your departments';
  const x = moveCost(site);
  if (!has(c, x)) return POOR;
  book.buy(c, 'fixed', x);
  c.hq.book += x;
  c.hq.site = site;
  c.hq.rent = SITE[site].price * (g.you.perks.includes('lease') ? 0.9 : 1);
  logCo(g, c, `Moved into ${SITE[site].name}`);
  return null;
}
export function buyFloor(c: Company, f: string): Res {
  const l = floor(c, f);
  if (!c.hq.site) return 'You need a head office first';
  if (l >= 3) return 'As good as it gets';
  if (slotsUsed(c) >= slotsOf(c.hq.site)) return 'No room left. Move to a larger office.';
  const x = FLOOR[f].cost[l];
  if (!has(c, x)) return POOR;
  book.buy(c, 'fixed', x);
  c.hq.book += x;
  c.hq.floors = { ...c.hq.floors, [f]: l + 1 };
  return null;
}
export function dropFloor(c: Company, f: string): Res {
  const l = floor(c, f);
  if (l < 1) return null;
  if (f === 'exec' && l === 1 && (c.ceo || Object.keys(c.hq.exec).length)) return 'Your executives work there';
  c.hq.floors = { ...c.hq.floors, [f]: l - 1 };
  if (f === 'marketing' && l === 1) c.hq.camp = {};
  return null;
}
export function setCampaign(c: Company, id: string, l: Lvl): Res {
  if (floor(c, 'marketing') < 1) return 'Needs a marketing floor';
  c.hq.camp = { ...c.hq.camp, [id]: l };
  return null;
}
export function setStance(c: Company, s: Stance): Res {
  c.stance = s;
  return null;
}
/** An outside firm that you control follows a new direction, once in half a year. */
export function steer(g: Game, c: Company, s: Stance): Res {
  if (!c.ext || c.stance === s) return null;
  if ((g.flags[`steer_${c.id}`] ?? -99) > g.week - 26) return 'They are still working on your last idea';
  const v = { growth: 0.018, balanced: 0, profit: -0.018 };
  c.ext.g += v[s] - v[c.stance];
  c.ext.e *= 1 + ({ growth: -0.05, balanced: 0, profit: 0.05 }[s] - { growth: -0.05, balanced: 0, profit: 0.05 }[c.stance]);
  c.stance = s;
  g.flags[`steer_${c.id}`] = g.week;
  return null;
}

// ---------- money between you and your companies ----------
export const spareOf = (c: Company) => (c.ext ? Math.max(0, c.books.cash - c.ext.e * 0.08) : spare(c));
export function special(g: Game, c: Company, x: number): Res {
  if (!yours(g, c.id)) return 'You need the majority';
  if (x > spareOf(c) + 1) return 'The company needs this money';
  payDividend(g, c, x);
  return null;
}

// ---------- your private life ----------
export function buyHome(g: Game, id: string): Res {
  const x = homePrice(g, id);
  if (g.you.homes.includes(id)) return 'Already yours';
  if (g.you.cash < x) return POOR;
  g.you.cash -= x;
  g.you.homes.push(id);
  g.you.home = id;
  return null;
}
export function sellHome(g: Game, id: string): Res {
  if (id === 'home0' || !g.you.homes.includes(id)) return 'Not for sale';
  const x = homePrice(g, id) * 0.96;
  if (g.you.debt > 0 && (g.you.homes.filter((h) => h !== id).reduce((t, h) => t + HOME[h].price, 0) * homeIndex(g)) * 0.7 < g.you.debt - x) return 'The mortgage is larger than what would be left';
  g.you.cash += x;
  g.you.homes = g.you.homes.filter((h) => h !== id);
  const over = Math.max(0, -mortgageRoom(g));
  if (over > 0) {
    const p = Math.min(over, g.you.cash, g.you.debt);
    g.you.cash -= p;
    g.you.debt -= p;
  }
  if (g.you.home === id) g.you.home = g.you.homes[g.you.homes.length - 1] ?? 'home0';
  return null;
}
const mortgageRoom = (g: Game) => g.you.homes.reduce((t, h) => t + HOME[h].price * homeIndex(g), 0) * 0.6 - g.you.debt;
export function moveHome(g: Game, id: string): Res {
  if (g.you.homes.includes(id)) g.you.home = id;
  return null;
}
export function mortgage(g: Game, x: number): Res {
  if (x > 0) {
    if (x > mortgageLeft(g)) return 'The bank will not go that far';
    g.you.debt += x;
    g.you.cash += x;
    return null;
  }
  const p = Math.min(-x, g.you.debt, g.you.cash);
  g.you.debt -= p;
  g.you.cash -= p;
  return null;
}
export function buyItem(g: Game, id: string): Res {
  const i = ITEM[id];
  if (g.you.items.includes(id)) return 'Already yours';
  if (g.you.items.length >= HOME[g.you.home].slots) return 'No room at home. A larger place would help.';
  if (g.you.cash < i.price) return POOR;
  g.you.cash -= i.price;
  g.you.items.push(id);
  g.flags[`item_${id}`] = g.week;
  gainXp(g, 10);
  return null;
}
export function sellItem(g: Game, id: string): Res {
  if (id === 'dog') return 'You do not sell a friend';
  if (!g.you.items.includes(id)) return null;
  g.you.cash += itemValue(g, id) * 0.92;
  g.you.items = g.you.items.filter((x) => x !== id);
  return null;
}
export function give(g: Game, id: string): Res {
  const p = PROJECT[id];
  if (g.projects.includes(id)) return 'Already built';
  if (g.you.cash < p.price) return POOR;
  g.you.cash -= p.price;
  g.you.gave += p.price;
  g.projects.push(id);
  for (const c of Object.values(g.cos)) if (!c.dead && yours(g, c.id)) c.rep = clamp(c.rep + 0.12, 0, 1);
  gainXp(g, 80 + Math.log10(p.price) * 40);
  return null;
}
/** Buy (x > 0) or sell shares of the index fund. */
export function fund(g: Game, x: number): Res {
  if (x > 0) {
    if (x > g.you.cash) return POOR;
    g.you.cash -= x;
    g.you.fund += x / g.eco.fund;
    g.you.fundCost += x;
    g.stats.trades++;
    return null;
  }
  const n = Math.min(g.you.fund, -x / g.eco.fund);
  if (n <= 0) return null;
  g.you.fundCost *= 1 - n / g.you.fund;
  g.you.fund -= n;
  g.you.cash += n * g.eco.fund;
  return null;
}
/** Hand a company over to a chief executive who already works there, or take it back. */
export function promote(c: Company, r: Role): Res {
  const p = c.hq.exec[r];
  if (!p || c.ceo) return 'Not possible now';
  delete c.hq.exec[r];
  p.role = 'ceo';
  p.pay = Math.round((p.pay * 1.7) / 10) * 10;
  p.mood = 0.9;
  c.ceo = p;
  return null;
}
export { avg, checkControl, fair, perShare, stake };
export type { HotelCfg };
