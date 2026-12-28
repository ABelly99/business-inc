/** People who decide for you: managers, executives, a chief executive. Rivals use the same brains. */
import { AREAS, SITE, SITES } from '../city/grid';
import { amenPick, autoUnit, fly, network, replan, startStaff, usualRate } from './auto';
import { creditLeft, borrow, LOANS, repay } from './bank';
import { avg, book, equipCost, exitValue, closeUnit, makeUnit, openUnit, quote, refitCost, TRAINING, DEPOSIT, uid } from './core';
import { AMENITIES, CAMPAIGNS, CARS, LABS, PLANE, STARS } from './data/offers';
import { type Around, amenSlots, around, carsOf, cloneUnit, floor, has, settled } from './eval';
import { prospect } from './forecast';
import { groupPerk, spare } from './market';
import { live } from './own';
import { makePerson, overall } from './people';
import { chance, clamp, pick, rnd } from './rng';
import { letNow } from './streets';
import type { CoffeeCfg, Company, Game, Industry, Lvl, Person, Role, Skills, Stance, Unit, UnitOf } from './types';

type Field = keyof Skills;
export const say = (g: Game, u: Unit, t: string, by: string) => {
  u.notes.unshift({ w: g.week, t, by });
  if (u.notes.length > 14) u.notes.pop();
};
export const logCo = (g: Game, c: Company, t: string, by = '') => {
  c.log.unshift({ w: g.week, t, by });
  if (c.log.length > 30) c.log.pop();
};

// ---------- upkeep ----------
const WEAR: Record<Industry, number> = { coffee: 0.0062, hotel: 0.0042, taxi: 0.0075, airline: 0.004 };
export function wearWeek(c: Company, u: Unit) {
  const slow = floor(c, 'ops') >= 2 ? 0.75 : 1;
  const k = WEAR[u.kind] * slow * (u.mgr?.trait === 'calm' ? 0.85 : 1);
  if (u.kind === 'airline') {
    for (const p of u.cfg.planes) p.cond = Math.max(0.35, p.cond - k);
    u.cond = u.cfg.planes.length ? u.cfg.planes.reduce((t, p) => t + p.cond, 0) / u.cfg.planes.length : 1;
  } else u.cond = Math.max(0.2, u.cond - k);
}
export function renovateCost(u: Unit): number {
  const gap = 1 - u.cond;
  if (u.kind === 'airline') return Math.round(u.cfg.planes.reduce((t, p) => t + (1 - p.cond) * PLANE[p.t].lease * 5, 0));
  const size = u.kind === 'hotel' ? u.cfg.rooms * STARS[u.cfg.star].build * 0.32 : u.kind === 'taxi' ? carsOf(u) * 9500 : SITE[u.site].size * (30 + 26 * (u.cfg as CoffeeCfg).level) + 6000;
  return Math.round(size * gap);
}
export function renovate(c: Company, u: Unit): boolean {
  const x = renovateCost(u);
  if (x > c.books.cash) return false;
  book.buy(c, 'fixed', x);
  u.book += x;
  u.cond = 1;
  if (u.kind === 'airline') for (const p of u.cfg.planes) p.cond = 1;
  return true;
}

// ---------- who decides what ----------
export const FIELD_ROLE: Record<Field, Role> = { people: 'coo', numbers: 'cfo', promo: 'cmo', product: 'cpo' };
export interface Desk {
  sk: Skills;
  only: Field[];
  by: string;
}
/** The best available person for every kind of decision in a location. */
export function deskOf(g: Game, c: Company, u: Unit): Desk | null {
  const sk: Skills = { people: 0, product: 0, promo: 0, numbers: 0 };
  const only: Field[] = [];
  let by = '';
  const bonus = !c.ai && g.you.perks.includes('delegate') ? 0.8 : 0;
  for (const f of ['people', 'product', 'promo', 'numbers'] as Field[]) {
    let best = 0;
    if (u.auto && u.mgr) {
      best = u.mgr.sk[f];
      by ||= u.mgr.name;
    }
    const x = c.hq.exec[FIELD_ROLE[f]];
    if (x && c.hq.free[FIELD_ROLE[f]] && x.sk[f] > best) {
      best = x.sk[f];
      by = x.name;
    }
    if (c.ceo && c.ceo.sk[f] * 0.9 > best) {
      best = c.ceo.sk[f] * 0.9;
      by ||= c.ceo.name;
    }
    if (best > 0) {
      sk[f] = Math.min(10, best + bonus);
      only.push(f);
    }
  }
  return only.length ? { sk, only, by } : null;
}
const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/** Improvements that cost building money: amenities, cars, equipment. */
export function invest(g: Game, c: Company, u: Unit, money: number): { what: string; cost: number } | null {
  const ar = around(g, c, u);
  const now = settled(g, c, u, 5, ar).profit;
  let win: { what: string; cost: number; gain: number; go: () => void } | null = null;
  const consider = (what: string, cost: number, change: (x: Unit) => void, go: () => void, life = 90) => {
    if (cost > money) return;
    const t = structuredClone(u);
    change(t);
    const gain = settled(g, c, t, 5, ar).profit - now;
    if (gain * life > cost && (!win || gain / cost > win.gain / win.cost)) win = { what, cost, gain, go };
  };
  if (u.kind === 'hotel') {
    for (const a of AMENITIES) {
      if (u.cfg.amen.includes(a.id) || a.star > u.cfg.star || (a.lab && !has(c, a.lab)) || u.cfg.amen.length >= amenSlots(u.cfg.rooms)) continue;
      consider(`Opened the ${a.name.toLowerCase()}`, a.cost, (x) => x.kind === 'hotel' && x.cfg.amen.push(a.id), () => u.cfg.amen.push(a.id), 160);
    }
  } else if (u.kind === 'taxi') {
    const n = Math.max(2, Math.round(carsOf(u) * 0.2));
    for (const m of CARS) {
      if (m.lab && !has(c, m.lab)) continue;
      if (carsOf(u) + n > SITE[u.site].size) break;
      const cost = n * (m.price * (groupPerk(g, c, 'cars') ? 0.88 : 1) + g.eco.permit);
      const add = (x: Unit) => {
        if (x.kind !== 'taxi') return;
        x.cfg.fleet[m.id] = (x.cfg.fleet[m.id] ?? 0) + n;
        x.staff.n = Math.max(x.staff.n, startStaff(g, c, x));
      };
      consider(`Bought ${n} × ${m.name}`, cost, add, () => add(u), 75);
    }
  } else if (u.kind === 'coffee') {
    if (u.cfg.equip < 4) consider('Bought a better machine', equipCost(u.cfg.equip + 1) - equipCost(u.cfg.equip) * 0.4, (x) => x.kind === 'coffee' && x.cfg.equip++, () => u.cfg.equip++, 80);
    if (u.cfg.level < 5) {
      const l = u.cfg.level + 1;
      const nicer = (x: Unit) => {
        if (x.kind !== 'coffee') return;
        x.cfg.level = l;
        x.cond = 1;
      };
      consider('Built a nicer interior', refitCost(u.site, u.cfg.level, u.cfg.style, l, u.cfg.style), nicer, () => nicer(u), 110);
    }
  }
  const w = win as { what: string; cost: number; gain: number; go: () => void } | null;
  if (!w) return null;
  if (u.kind === 'taxi') {
    const n = Math.max(2, Math.round(carsOf(u) * 0.2));
    book.buy(c, 'permits', n * g.eco.permit);
    book.buy(c, 'fixed', w.cost - n * g.eco.permit);
    u.book += w.cost - n * g.eco.permit;
  } else {
    book.buy(c, 'fixed', w.cost);
    u.book += w.cost;
  }
  u.spent += w.cost;
  w.go();
  return { what: w.what, cost: w.cost };
}
type Air = UnitOf<'airline'>;
/** The same airline with another fleet and the timetable for it. A copy, to look at only. */
function refit(g: Game, c: Company, u: Air, planes: Air['cfg']['planes'], skill: number): Air {
  const t = cloneUnit(u);
  t.cfg.planes = planes;
  fly(g, t, network(g, c, t, planes, skill).routes);
  return t;
}
const adopt = (u: Air, t: Air) => {
  u.cfg = t.cfg;
  u.staff.n = t.staff.n;
};
/** What the airline earns with the aircraft it has, when they are used well. */
const usedWell = (g: Game, c: Company, u: Air, ar: Around) => Math.max(settled(g, c, u, 5, ar).profit, settled(g, c, refit(g, c, u, u.cfg.planes, 10), 5, ar).profit);
/** The middle of every season. An aircraft stays for years, so no single week may judge it. */
const seasons = (g: Game, weeks = [3, 16, 29, 42]): Game[] => weeks.map((w) => ({ ...g, week: g.week - (g.week % 52) + w }));
/** What one more aircraft would bring a week over the year, all costs paid, with the best timetable for it. */
export function planeGain(g: Game, c: Company, u: Air, t: string): number {
  const fleet = [...u.cfg.planes, { id: '', t, own: false, cond: 1 }];
  const gains = seasons(g).map((s) => {
    const ar = around(s, c, u);
    return settled(s, c, refit(s, c, u, fleet, 10), 5, ar).profit - usedWell(s, c, u, ar);
  });
  return avg(gains, gains.length);
}
/** One more aircraft, when the timetable with it earns back what it costs in about a year and a half. */
export function growFleet(g: Game, c: Company, u: Air, money: number, skill = 7): { name: string; cost: number } | null {
  const when = seasons(g, [16, 42]).map((s) => ({ s, ar: around(s, c, u) }));
  const base = when.map(({ s, ar }) => usedWell(s, c, u, ar));
  let win: { t: string; planes: Air['cfg']['planes']; more: number; cost: number } | null = null;
  for (const t of ['prop', 'jet', 'long', 'wide']) {
    const cost = PLANE[t].lease * DEPOSIT + TRAINING;
    if (cost > money) continue;
    const planes = [...u.cfg.planes, { id: uid(g, 'a'), t, own: false, cond: 1 }];
    const more = avg(when.map(({ s, ar }, i) => settled(s, c, refit(s, c, u, planes, skill), 5, ar).profit - base[i]), when.length) - cost / 80;
    if (more > 0 && (!win || more > win.more)) win = { t, planes, more, cost };
  }
  if (!win) return null;
  book.buy(c, 'deposits', PLANE[win.t].lease * DEPOSIT);
  book.buy(c, 'fixed', TRAINING);
  u.book += TRAINING;
  u.spent += win.cost;
  adopt(u, refit(g, c, u, win.planes, skill));
  return { name: PLANE[win.t].name, cost: win.cost };
}
/** Give back the aircraft that earns least when the airline bleeds. */
export function shrinkFleet(g: Game, c: Company, u: Air): string | null {
  if (u.cfg.planes.length < 2) return null;
  const ar = around(g, c, u);
  const base = settled(g, c, u, 5, ar).profit;
  let win: { t: string; plan: Air; gain: number } | null = null;
  for (const t of new Set(u.cfg.planes.map((p) => p.t))) {
    const rest = [...u.cfg.planes];
    rest.splice(rest.findIndex((p) => p.t === t), 1);
    const plan = refit(g, c, u, rest, 9);
    const gain = settled(g, c, plan, 5, ar).profit - base;
    if (gain > 4000 && (!win || gain > win.gain)) win = { t, plan, gain };
  }
  if (!win) return null;
  const d = Math.min(c.books.deposits, PLANE[win.t].lease * DEPOSIT);
  book.sell(c, 'deposits', d, d * 0.6);
  adopt(u, win.plan);
  return PLANE[win.t].name;
}

// ---------- new locations ----------
export function takenSites(g: Game): Set<string> {
  const s = new Set<string>();
  for (const c of live(g)) {
    for (const u of c.units) s.add(u.site);
    if (c.hq.site) s.add(c.hq.site);
  }
  return s;
}
const KIND_SITE: Record<Industry, string> = { coffee: 'shop', hotel: 'lot', taxi: 'garage', airline: 'airport' };
/** Addresses where no company is. With `all` also those that somebody small still rents. */
export function freeSites(g: Game, kind: Industry, all = false) {
  const t = takenSites(g);
  return SITES.filter((s) => s.kind === KIND_SITE[kind] && (kind === 'airline' || !t.has(s.id)) && (all || !letNow(g, s.id)));
}
/** The café style that earns most with the people around an address, its price included. */
export function styleFor(site: string, premium = false): string {
  const a = AREAS[SITE[site].area];
  return Object.entries({ express: a.office, loft: a.student * 1.05, green: a.tourist, corner: a.resident * 0.9, grand: a.wealth * 0.8 * (premium ? 1.3 : 0.7) }).sort((x, y) => y[1] - x[1])[0][0];
}
/** A sensible first version of a location. */
export function draft(g: Game, c: Company, site: string, kind: Industry, style: 'premium' | 'cheap' | 'classic'): Unit {
  const s = SITE[site];
  const a = AREAS[s.area];
  if (kind === 'coffee') {
    const u = makeUnit(g, c.id, site, 'coffee', {
      menu: style === 'cheap' ? ['filter', 'latte', 'tea', 'pastry', 'bagel'] : ['filter', 'latte', 'tea', 'pastry', 'bagel', 'sandwich'].slice(0, clamp(4 + Math.floor(s.size / 260), 5, 6)),
      price: style === 'cheap' ? 0.95 : style === 'premium' ? 1.2 : 1.08, beans: style === 'premium' ? 1 : 0, equip: style === 'premium' ? 2 : 1, style: styleFor(site, style === 'premium'),
      level: style === 'premium' ? 3 : 2, hours: a.night > 0.7 ? 2 : 1,
    }, 4);
    u.staff.n = startStaff(g, c, u);
    return u;
  }
  if (kind === 'hotel') {
    const star = clamp(Math.round(2.2 + a.wealth * 1.6 + (style === 'premium' ? 1 : style === 'cheap' ? -1 : 0)), 2, 5);
    const u = makeUnit(g, c.id, site, 'hotel', { rooms: s.size, star, rate: 200, amen: [] }, 5);
    u.cfg.amen = amenPick(u.cfg);
    u.cfg.rate = usualRate(u);
    u.staff.n = startStaff(g, c, u);
    return u;
  }
  if (kind === 'taxi') {
    const u = makeUnit(g, c.id, site, 'taxi', { fleet: { [style === 'cheap' ? 'used' : style === 'premium' ? 'ev' : 'hybrid']: Math.min(s.size, 8) }, fare: style === 'cheap' ? 0.95 : 1.08, split: 0.42, surge: style !== 'premium', focus: 'all' }, 2);
    u.staff.n = startStaff(g, c, u);
    return u;
  }
  const u = makeUnit(g, c.id, site, 'airline', { gates: 1, lounge: 0, cabin: style === 'cheap' ? 0 : 1, planes: [{ id: uid(g, 'a'), t: 'prop', own: false, cond: 1 }], routes: {} }, 7);
  u.promo = style === 'cheap' ? { search: 1 } : { search: 1, corp: 1 };
  fly(g, u, network(g, c, u, u.cfg.planes).routes);
  return u;
}
/** The same plan, cut to the money that is there, with some left for the first weeks. If nothing helps, it stays as it was meant. */
export function trim(g: Game, c: Company, u: Unit, purse: number): Unit {
  const fits = (x: Unit) => quote(c.ai ? null : g, x.site, x.kind, x.cfg, g.eco.permit).total + x.rent * 8 <= purse;
  if (fits(u)) return u;
  const tries: Unit[] = [];
  const x = cloneUnit(u);
  if (x.kind === 'coffee') {
    x.cfg.level = 1;
    tries.push(x);
  } else if (x.kind === 'taxi') {
    const m = Object.keys(x.cfg.fleet)[0];
    while (!fits(x) && x.cfg.fleet[m] > 3) x.cfg.fleet[m]--;
    tries.push(x);
  } else if (x.kind === 'hotel') {
    // fewer rooms, or the same number of plainer ones: whatever earns more
    x.cfg.amen = [];
    for (const star of [x.cfg.star, x.cfg.star - 1]) {
      if (star < 2) continue;
      const y = cloneUnit(x);
      y.cfg.star = star;
      while (!fits(y) && y.cfg.rooms > 20) y.cfg.rooms -= 2;
      y.cfg.rate = usualRate(y);
      tries.push(y);
    }
  }
  for (const y of tries) y.staff.n = startStaff(g, c, y);
  const good = tries.filter(fits).map((y) => ({ y, p: prospect(g, c, y, 5).profit })).sort((a, b) => b.p - a.p);
  return good[0]?.y ?? u;
}
export interface SiteIdea {
  unit: Unit;
  cost: number;
  profit: number;
  /** weeks until it has earned its cost */
  back: number;
}
/** Look at a handful of free places and pick the most promising. */
export function scout(g: Game, c: Company, kind: Industry, money: number, skill: number, tries = 7): SiteIdea | null {
  if (kind === 'airline' && c.units.some((u) => u.kind === 'airline')) return null;
  const free = freeSites(g, kind);
  let best: SiteIdea | null = null;
  const style = c.ai?.style ?? (c.brand > 0.4 ? 'premium' : 'classic');
  for (let i = 0; i < Math.min(tries, free.length); i++) {
    const s = pick(g, free);
    const u = draft(g, c, s.id, kind, style);
    let cost = quote(c.ai ? null : g, s.id, kind, u.cfg, g.eco.permit).total;
    if (cost > money && u.kind === 'hotel') {
      u.cfg.rooms = Math.round(u.cfg.rooms * 0.7);
      u.cfg.amen = u.cfg.amen.slice(0, 1);
      u.staff.n = startStaff(g, c, u);
      cost = quote(c.ai ? null : g, s.id, kind, u.cfg, g.eco.permit).total;
    }
    if (cost > money) continue;
    const p = prospect(g, c, u, 5).profit * (1 + (rnd(g) - 0.5) * (1 - skill / 10) * 0.6);
    if (p <= 0) continue;
    const back = cost / p;
    if (!best || back < best.back) best = { unit: u, cost, profit: p, back };
  }
  return best;
}
/** Pay, build and put somebody in charge. */
export function openIdea(g: Game, c: Company, idea: SiteIdea, q: number): Unit {
  const u = idea.unit;
  u.id = uid(g, 'u');
  openUnit(g, c, u);
  if (!c.ai) {
    u.mgr = makePerson(g, 'manager', clamp(q - 1, 2.5, 8.5));
    u.mgr.since = g.week;
    u.mgr.seen = true;
    u.auto = true;
  }
  return u;
}

// ---------- a company that runs itself ----------
const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};
/** Weekly work of everybody who may decide alone in one of your companies. */
export function staffWork(g: Game, c: Company) {
  const ceo = c.ceo;
  const free = (r: Role): Person | null => (c.hq.exec[r] && c.hq.free[r] ? (c.hq.exec[r] ?? null) : ceo);
  const stance: Stance = c.stance;
  for (const u of c.units) {
    if (u.build > 0) continue;
    if ((g.week + hash(u.id)) % 4 === 0) {
      const d = deskOf(g, c, u);
      if (d) {
        const done = autoUnit(g, c, u, d.sk, u.mgr && u.auto ? u.stance : stance, { only: d.only });
        if (done.length) say(g, u, `Changed ${list(done)}`, d.by);
        if (u.kind === 'airline' && d.only.includes('product') && (g.week + hash(u.id)) % 12 === 0 && replan(g, c, u, d.sk.product)) say(g, u, 'Wrote a new timetable', d.by);
      }
    }
    const coo = free('coo');
    const cares = (u.mgr && u.auto) || coo;
    if (cares && u.cond < 0.66 && renovateCost(u) < spare(c) * 0.6 && renovate(c, u)) say(g, u, 'Renovated everything', coo?.name ?? u.mgr?.name ?? '');
    if (coo && !u.mgr && (g.week + hash(u.id)) % 3 === 0) {
      const p = makePerson(g, 'manager', clamp(3 + coo.sk.people * 0.35 + floor(c, 'people') * 0.7, 2.5, 9));
      p.since = g.week;
      p.seen = true;
      u.mgr = p;
      u.auto = true;
      say(g, u, `Hired ${p.name} as manager`, coo.name);
    }
  }
  if (g.week % 4 === hash(c.id) % 4) {
    const cmo = free('cmo');
    if (cmo && floor(c, 'marketing') >= 1) campaigns(g, c, cmo.sk.promo, stance);
    const cfo = free('cfo');
    if (cfo) treasurer(g, c, cfo);
    const cpo = free('cpo');
    if (cpo && floor(c, 'lab') >= 1 && !c.hq.lab) {
      const p = LABS.filter((l) => l.ind === c.sector && !has(c, l.id) && l.floor <= floor(c, 'lab') && l.cost < spare(c) * 0.5).sort((a, b) => a.cost - b.cost)[0];
      if (p) {
        startLab(g, c, p.id);
        logCo(g, c, `Started the project ${p.name}`, cpo.name);
      }
    }
    const ops = free('cpo');
    if (ops && c.units.length) {
      const u = pick(g, c.units.filter((x) => x.build <= 0).length ? c.units.filter((x) => x.build <= 0) : c.units);
      if (u.build <= 0) {
        const r = u.kind === 'airline' ? null : invest(g, c, u, spare(c) * 0.35);
        if (r) say(g, u, r.what, ops.name);
      }
    }
  }
  const cdo = free('cdo');
  if (cdo && c.budget > 0 && g.week % 3 === hash(c.id) % 3 && c.sector !== 'holding') {
    const money = Math.min(c.budget, spare(c) * 0.9);
    const air = c.units.find((u): u is UnitOf<'airline'> => u.kind === 'airline');
    if (air) {
      const t = air.build <= 0 && money > 2e5 ? growFleet(g, c, air, money) : null;
      if (t) {
        c.budget -= t.cost;
        logCo(g, c, `Leased another ${t.name}`, cdo.name);
      }
    } else {
      const idea = scout(g, c, c.sector as Industry, money, cdo.sk.numbers, 9);
      if (idea && idea.back < (c.sector === 'hotel' ? 150 : 75)) {
        const u = openIdea(g, c, idea, cdo.sk.people);
        c.budget -= idea.cost;
        g.stats.opened++;
        logCo(g, c, `Opening in ${AREAS[SITE[u.site].area].name}, ${SITE[u.site].name}`, cdo.name);
      }
    }
  }
  if (ceo && g.week % 13 === 0) {
    const can = spare(c);
    c.budget = can * { growth: 0.85, balanced: 0.5, profit: 0.12 }[stance];
    c.payout = clamp({ growth: 0.1, balanced: 0.3, profit: 0.6 }[stance], 0, 0.9);
  }
}
export const labWeeks = (g: Game, c: Company, l: { weeks: number }) => Math.max(2, Math.round(l.weeks * (floor(c, 'lab') >= 2 ? 0.7 : 1) * (groupPerk(g, c, 'tech') ? 0.7 : 1)));
export function startLab(g: Game, c: Company, id: string): string | null {
  const l = LABS.find((x) => x.id === id);
  if (!l || c.hq.lab) return 'The lab is busy';
  if (l.cost > c.books.cash) return 'Not enough cash';
  book.expense(c, 'hq', l.cost);
  const w = labWeeks(g, c, l);
  c.hq.lab = { id, left: w, total: w };
  return null;
}
export const campCost = (g: Game, c: Company, id: string, l: number) => (l ? CAMPAIGNS.find((x) => x.id === id)!.cost[l - 1] * (groupPerk(g, c, 'media') ? 0.85 : 1) : 0);
export function campaigns(g: Game, c: Company, skill: number, stance: Stance) {
  const rev = avg(c.wkRev, 8);
  let money = rev * { growth: 0.055, balanced: 0.035, profit: 0.018 }[stance] * (0.8 + skill * 0.04);
  for (const k of CAMPAIGNS) c.hq.camp[k.id] = 0;
  for (const k of CAMPAIGNS) {
    for (const l of [3, 2, 1] as Lvl[]) {
      if (campCost(g, c, k.id, l) <= money) {
        c.hq.camp[k.id] = l;
        money -= campCost(g, c, k.id, l);
        break;
      }
    }
  }
}
function treasurer(g: Game, c: Company, cfo: Person) {
  const dear = [...c.loans].sort((a, b) => b.rate - a.rate)[0];
  const free = spare(c);
  if (dear && free > dear.left * 1.3 && (dear.rate > g.eco.rate + 0.03 || cfo.sk.numbers > 6)) {
    repay(g, c, dear.id, dear.left);
    logCo(g, c, `Paid back the ${dear.name.toLowerCase()}`, cfo.name);
  }
  if (c.books.cash < 0) {
    const k = LOANS[0];
    const x = Math.min(creditLeft(g, c, k), Math.round(-c.books.cash * 1.5 + 2e4));
    if (x > 5000 && !borrow(g, c, k, x)) logCo(g, c, 'Took a small loan to get through a tight month', cfo.name);
  }
}

// ---------- rivals ----------
export function rivalWeek(g: Game, c: Company, tell: (t: string, b: string, sec: 'business' | 'city') => void) {
  const p = c.ai;
  if (!p) return;
  const q = p.skill;
  const sk: Skills = { people: q, product: q, promo: q, numbers: q };
  for (const u of c.units) {
    if (u.build > 0) continue;
    if ((g.week + hash(u.id)) % 6 === 0) autoUnit(g, c, u, sk, c.stance, {});
    if (u.cond < 0.55 + q * 0.02 && renovateCost(u) < Math.max(0, c.books.cash) * 0.5) renovate(c, u);
  }
  const income = avg(c.wkOp, 13);
  const cash = c.books.cash;
  if (c.sector === 'airline') {
    const u = c.units[0] as UnitOf<'airline'> | undefined;
    if (u && u.build <= 0 && (g.week + hash(c.id)) % 13 === 0) {
      replan(g, c, u, q);
      if (income < 0 && u.cfg.planes.length > 2 && g.week > 13) {
        const t = shrinkFleet(g, c, u);
        if (t) tell(`${c.name} parks a ${t}`, 'The aircraft goes back to its owner. The coffee on board stays.', 'business');
      } else if (income > 20e3 && cash > 2.5e6 && chance(g, p.appetite * g.eco.conf) && u.cfg.planes.length < 14) {
        const t = growFleet(g, c, u, cash * 0.6, q);
        if (t) tell(`${c.name} adds a ${t.name}`, `${c.name} grows its fleet at JFK to ${u.cfg.planes.length} aircraft.`, 'business');
      }
    }
  } else if ((g.week + hash(c.id)) % 13 === 0 && chance(g, p.appetite * g.eco.conf)) {
    const most = { coffee: 12, hotel: 7, taxi: 5 }[c.sector as 'coffee'] ?? 6;
    // the city always keeps free addresses for you
    const kind = c.sector as Industry;
    const all = SITES.filter((s) => s.kind === KIND_SITE[kind]).length;
    if (c.units.length < most && freeSites(g, kind, true).length > all * 0.36) {
      const idea = scout(g, c, c.sector as Industry, cash * 0.75, q, 6);
      if (idea && idea.back < (c.sector === 'hotel' ? 170 : 90)) {
        openIdea(g, c, idea, q);
        const a = AREAS[SITE[idea.unit.site].area].name;
        tell(`${c.name} comes to ${a}`, `Builders have started at ${SITE[idea.unit.site].name}. ${p.tagline ? `“${p.tagline}”, says the sign.` : ''}`, 'city');
      }
    }
    const t = pick(g, c.units.filter((u) => u.build <= 0).length ? c.units.filter((u) => u.build <= 0) : c.units);
    if (t && t.build <= 0 && cash > 1e5) invest(g, c, t, cash * 0.3);
  }
  for (const u of [...c.units]) {
    if (u.red > 26 && c.units.length > 1 && u.kind !== 'airline' && avg(u.hist.map((h) => h.p), 13) < -400) {
      closeUnit(g, c, u);
      tell(`${c.name} gives up at ${SITE[u.site].name}`, 'After half a year in the red, the sign came down on Friday. The address is free again.', 'city');
    }
  }
  const aim = clamp(0.16 + q * 0.035 + c.units.length * 0.012, 0, 0.8);
  c.brand += (aim - c.brand) * 0.01;
}
export { exitValue, overall };
