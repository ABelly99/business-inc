/** The books, and everything that costs money to build. */
import { AREAS, SITE } from '../city/grid';
import { AMENITY, CAR, PLANE, STARS, STYLE } from './data/offers';
import { GATE_RENT } from './eval';
import { clamp } from './rng';
import type { AirCfg, Books, CoffeeCfg, Company, Flow, FlowKey, Game, HotelCfg, Industry, TaxiCfg, Unit, UnitBase, UnitOf } from './types';

export const uid = (g: Game, p = 'x') => `${p}${(g.uid++).toString(36)}`;

// ---------- double-entry helpers. Every one keeps assets = debts + equity ----------
export const flow0 = (): Flow => ({
  rev: 0, extra: 0, goods: 0, wages: 0, rent: 0, promo: 0, other: 0, hq: 0, dep: 0, interest: 0, divIn: 0, gain: 0, tax: 0, capex: 0, sold: 0,
  stakeOut: 0, stakeIn: 0, borrow: 0, repay: 0, issue: 0, buyback: 0, divOut: 0, taxPaid: 0,
});
export const books0 = (): Books => ({ cash: 0, fixed: 0, land: 0, permits: 0, stakes: 0, deposits: 0, goodwill: 0, loans: 0, tax: 0, paid: 0, kept: 0 });
export const addFlow = (a: Flow, b: Flow) => {
  for (const k in b) a[k as FlowKey] += b[k as FlowKey];
};
type In = 'rev' | 'extra' | 'divIn';
type Out = 'goods' | 'wages' | 'rent' | 'promo' | 'other' | 'hq' | 'interest';
export type Asset = 'fixed' | 'land' | 'permits' | 'deposits';
export const book = {
  income(c: Company, k: In, x: number) {
    c.books.cash += x;
    c.books.kept += x;
    c.wk[k] += x;
  },
  expense(c: Company, k: Out, x: number) {
    c.books.cash -= x;
    c.books.kept -= x;
    c.wk[k] += x;
  },
  wear(c: Company, x: number) {
    c.books.fixed -= x;
    c.books.kept -= x;
    c.wk.dep += x;
  },
  buy(c: Company, a: Asset, x: number) {
    c.books.cash -= x;
    c.books[a] += x;
    c.wk.capex += x;
  },
  /** Sell or scrap something that stands in the books at `was`. */
  sell(c: Company, a: Asset, was: number, got: number) {
    c.books.cash += got;
    c.books[a] -= was;
    c.books.kept += got - was;
    c.wk.sold += got;
    c.wk.gain += got - was;
  },
  borrow(c: Company, x: number) {
    c.books.cash += x;
    c.books.loans += x;
    c.wk.borrow += x;
  },
  repay(c: Company, x: number) {
    c.books.cash -= x;
    c.books.loans -= x;
    c.wk.repay += x;
  },
  taxDue(c: Company, x: number) {
    c.books.tax += x;
    c.books.kept -= x;
    c.wk.tax += x;
  },
  taxPay(c: Company, x: number) {
    c.books.cash -= x;
    c.books.tax -= x;
    c.wk.taxPaid += x;
  },
  issue(c: Company, x: number) {
    c.books.cash += x;
    c.books.paid += x;
    c.wk.issue += x;
  },
  buyback(c: Company, x: number) {
    c.books.cash -= x;
    c.books.paid -= x;
    c.wk.buyback += x;
  },
  dividend(c: Company, x: number) {
    c.books.cash -= x;
    c.books.kept -= x;
    c.wk.divOut += x;
  },
  stakeBuy(c: Company, id: string, x: number) {
    c.books.cash -= x;
    c.books.stakes += x;
    c.cost[id] = (c.cost[id] ?? 0) + x;
    c.wk.stakeOut += x;
  },
  /** Sell a part (0..1) of a holding. */
  stakeSell(c: Company, id: string, part: number, got: number) {
    if (part > 0.9999) part = 1;
    const was = (c.cost[id] ?? 0) * part;
    c.cost[id] = (c.cost[id] ?? 0) - was;
    if (part === 1) delete c.cost[id];
    c.books.cash += got;
    c.books.stakes -= was;
    c.books.kept += got - was;
    c.wk.stakeIn += got;
    c.wk.gain += got - was;
  },
};
export const assets = (b: Books) => b.cash + b.fixed + b.land + b.permits + b.stakes + b.deposits + b.goodwill;
export const equity = (b: Books) => assets(b) - b.loans - b.tax;
export const netOf = (f: Flow) => f.rev + f.extra + f.divIn + f.gain - f.goods - f.wages - f.rent - f.promo - f.other - f.hq - f.interest - f.dep - f.tax;
export const opOf = (f: Flow) => netOf(f) - f.divIn - f.gain;
export const cashOf = (f: Flow) => ({
  ops: f.rev + f.extra + f.divIn - f.goods - f.wages - f.rent - f.promo - f.other - f.hq - f.interest - f.taxPaid,
  inv: f.sold + f.stakeIn - f.capex - f.stakeOut,
  fin: f.borrow + f.issue - f.repay - f.buyback - f.divOut,
});
export const avg = (a: number[], n: number, skip = 0) => {
  const e = a.length - skip;
  const s = a.slice(Math.max(0, e - n), Math.max(0, e));
  return s.length ? s.reduce((x, y) => x + y, 0) / s.length : 0;
};

// ---------- what a location costs ----------
export interface Bill {
  label: string;
  amt: number;
  acct: Asset;
}
export interface Quote {
  bill: Bill[];
  total: number;
  weeks: number;
}
/** dollars per square foot; every shop needs a counter, water and a door first */
const FIT = [0, 60, 96, 138, 192, 268];
const BASE_SQFT = 420;
const EQUIP = [0, 16e3, 38e3, 76e3, 134e3];
export const EQUIP_NAMES = ['', 'Basic machine', 'Two-group machine', 'Precision set', 'Showpiece bar'];
export const LEVEL_NAMES = ['', 'Bare', 'Cosy', 'Designed', 'Refined', 'Lavish'];
export const LICENCE = 900e3;
/** weeks of rent that a landlord keeps as security */
const DEPOSIT_RENT = 8;
/** weeks of lease that the owner of an aircraft wants in advance */
export const DEPOSIT = 26;
export const TRAINING = 90e3;
/** Hotel land costs about what the map says, more in the best streets. */
export const landOf = (site: string) => Math.round((SITE[site].price * 1.15) / 5e3) * 5e3;
const cheap = (g: Game | null) => (g?.you.perks.includes('builder') ? 0.88 : 1);
export function quote(g: Game | null, site: string, kind: Industry, cfg: Unit['cfg'], permit = 36e3, perks?: Set<string>): Quote {
  const s = SITE[site];
  const b: Bill[] = [];
  let weeks = 3;
  const k = cheap(g);
  if (kind === 'coffee') {
    const c = cfg as CoffeeCfg;
    b.push({ label: 'Interior', amt: (s.size + BASE_SQFT) * FIT[c.level] * STYLE[c.style].cost * k * (perks?.has('store') ? 0.9 : 1), acct: 'fixed' });
    b.push({ label: EQUIP_NAMES[c.equip], amt: EQUIP[c.equip], acct: 'fixed' });
    b.push({ label: 'Rent deposit', amt: s.price * DEPOSIT_RENT, acct: 'deposits' });
    weeks = c.level >= 4 ? 5 : c.level === 3 ? 4 : 3;
  } else if (kind === 'hotel') {
    const c = cfg as HotelCfg;
    b.push({ label: 'Land', amt: landOf(site), acct: 'land' });
    b.push({ label: `${c.rooms} rooms`, amt: c.rooms * STARS[c.star].build * (0.85 + 0.15 * AREAS[s.area].rent) * k, acct: 'fixed' });
    const am = c.amen.reduce((t, a) => t + AMENITY[a].cost, 0) * k;
    if (am) b.push({ label: 'Amenities', amt: am, acct: 'fixed' });
    weeks = Math.round(5 + c.rooms / 8 + c.star);
  } else if (kind === 'taxi') {
    const c = cfg as TaxiCfg;
    const n = Object.values(c.fleet).reduce((x, y) => x + y, 0);
    b.push({ label: 'Workshop and paint', amt: (14e3 + s.size * 900) * k, acct: 'fixed' });
    b.push({ label: 'Cars', amt: Object.entries(c.fleet).reduce((t, [m, q]) => t + CAR[m].price * q, 0) * (perks?.has('cars') ? 0.88 : 1), acct: 'fixed' });
    b.push({ label: 'Taxi licences', amt: n * permit, acct: 'permits' });
    b.push({ label: 'Rent deposit', amt: s.price * DEPOSIT_RENT, acct: 'deposits' });
    weeks = 2;
  } else {
    const c = cfg as AirCfg;
    b.push({ label: 'Operating licence', amt: LICENCE * k, acct: 'fixed' });
    b.push({ label: 'Gate deposit', amt: c.gates * GATE_RENT * 8, acct: 'deposits' });
    const l = c.planes.reduce((t, p) => t + (p.own ? 0 : PLANE[p.t].lease * DEPOSIT), 0);
    if (l) b.push({ label: 'Aircraft lease deposit', amt: l, acct: 'deposits' });
    const o = c.planes.reduce((t, p) => t + (p.own ? PLANE[p.t].price : 0), 0);
    if (o) b.push({ label: 'Aircraft', amt: o, acct: 'fixed' });
    b.push({ label: 'Crew training', amt: c.planes.length * TRAINING, acct: 'fixed' });
    weeks = 4;
  }
  return { bill: b, total: b.reduce((t, x) => t + x.amt, 0), weeks: Math.max(1, Math.round(weeks * (g?.you.perks.includes('fast') ? 0.67 : 1))) };
}
export const fitCost = (site: string, level: number, style: string) => (SITE[site].size + BASE_SQFT) * FIT[level] * STYLE[style].cost;
/** Another interior: pipes, floor and counter can stay, so what is there already counts. Only a new look costs half of an interior. */
export function refitCost(site: string, level: number, style: string, toLevel: number, toStyle: string): number {
  if (level === toLevel && style === toStyle) return 0;
  const next = fitCost(site, toLevel, toStyle);
  return Math.round(Math.max(next * 0.5, next - 0.6 * fitCost(site, level, style)));
}
export const equipCost = (n: number) => EQUIP[n];

export function baseUnit(g: Game, co: string, site: string, n: number): UnitBase {
  return {
    id: uid(g, 'u'), co, site, opened: g.week, build: 0, buildTotal: 0, staff: { n, wage: 1, skill: 0.36, morale: 0.7 }, mgr: null, auto: false, stance: 'balanced', promo: {}, cond: 1, aw: 0.22,
    r4: [3, 3, 3, 3], rent: SITE[site].kind === 'lot' ? 0 : SITE[site].price, book: 0, spent: 0, last: null, hist: [], total: 0, act: [], fx: [], mem: 0, notes: [], red: 0,
  };
}
export function makeUnit<K extends Industry>(g: Game, co: string, site: string, kind: K, cfg: UnitOf<K>['cfg'], n: number): UnitOf<K> {
  return { ...baseUnit(g, co, site, n), kind, cfg } as unknown as UnitOf<K>;
}
/** Pay for a location and start building. */
export function openUnit(g: Game, c: Company, u: Unit, perks?: Set<string>): Quote {
  const q = quote(c.ai ? null : g, u.site, u.kind, u.cfg, g.eco.permit, perks);
  for (const b of q.bill) {
    book.buy(c, b.acct, b.amt);
    if (b.acct === 'fixed') u.book += b.amt;
  }
  u.spent = q.total;
  u.build = u.buildTotal = q.weeks;
  u.opened = g.week + q.weeks;
  c.units.push(u);
  return q;
}
export const depositOf = (u: Unit): number =>
  u.kind === 'coffee' || u.kind === 'taxi' ? u.rent * DEPOSIT_RENT : u.kind === 'airline' ? u.cfg.gates * GATE_RENT * 8 + u.cfg.planes.reduce((t, p) => t + (p.own ? 0 : PLANE[p.t].lease * DEPOSIT), 0) : 0;
/** What a buyer would pay today. */
export function exitValue(g: Game, c: Company, u: Unit): { got: number; land: number; permits: number; dep: number; fixed: number } {
  const p = avg(u.hist.map((h) => h.p), 13);
  const n = u.kind === 'taxi' ? Object.values(u.cfg.fleet).reduce((x, y) => x + y, 0) : 0;
  const land = u.kind === 'hotel' ? landOf(u.site) : 0;
  const permits = n * g.eco.permit * 0.96;
  const dep = Math.min(depositOf(u), Math.max(0, c.books.deposits));
  const scrap = { coffee: 0.34, hotel: 0.72, taxi: 0.62, airline: 0.6 }[u.kind];
  const going = { coffee: 24, hotel: 70, taxi: 22, airline: 26 }[u.kind];
  const open = u.build <= 0 ? clamp(u.hist.length / 20, 0, 1) : 0;
  const fixed = Math.max(u.book * scrap, u.book * scrap + Math.max(0, p) * going * open);
  return { got: Math.round(land * 0.97 + permits + dep + fixed), land, permits, dep, fixed };
}
export function closeUnit(g: Game, c: Company, u: Unit): number {
  const v = exitValue(g, c, u);
  if (v.land) book.sell(c, 'land', v.land, v.land * 0.97);
  const n = u.kind === 'taxi' ? Object.values(u.cfg.fleet).reduce((x, y) => x + y, 0) : 0;
  if (n) {
    const all = c.units.reduce((t, x) => t + (x.kind === 'taxi' ? Object.values(x.cfg.fleet).reduce((a, b) => a + b, 0) : 0), 0);
    book.sell(c, 'permits', (c.books.permits * n) / Math.max(1, all), v.permits);
  }
  if (v.dep) book.sell(c, 'deposits', v.dep, v.dep);
  book.sell(c, 'fixed', u.book, v.fixed);
  u.book = 0;
  c.units = c.units.filter((x) => x.id !== u.id);
  return v.got;
}
