/** What companies are worth, the stock exchange, and every way to buy, sell, list or merge a company. */
import { avg, assets, book, equity, exitValue, uid } from './core';
import { FIRM, TYCOON } from './data/world';
import { floor } from './eval';
import { bossOf, live, MARKET, stake, wouldLoop, YOU, yours } from './own';
import { makePerson } from './people';
import { clamp, gauss, rnd } from './rng';
import { money } from './say';
import type { Company, Game, Sector, Unit } from './types';

// ---------- value ----------
const PE: Partial<Record<Sector, number>> = { coffee: 15, hotel: 16, taxi: 12.5, airline: 8.5 };
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** Buyers pay less for a company whose shares cannot be sold on any day. */
export const PRIVATE = 0.7;
/** Years of profit that a buyer pays for. Small firms sell cheap, large steady ones do not. */
export function multiple(g: Game, sector: Sector, yearly: number): number {
  const size = smooth((Math.log10(Math.max(1, yearly)) - 5.1) / 2.4);
  const mood = (1 - (g.eco.rate - 0.045) * 4) * (0.35 + 0.65 * g.eco.conf);
  return (PE[sector] ?? 13) * (0.15 + 0.85 * size) * mood;
}
const TAX = 0.24;
/** Going value of one location: its profits when it is established, its cost while it is new. */
export function unitValue(g: Game, c: Company, u: Unit, m: number): number {
  const n = u.hist.length;
  const w = clamp((n - 3) / 13, 0, 1);
  // the last quarter shows what is new, the last year takes the season out
  const h = u.hist.map((x) => x.p);
  const p = (avg(h, 13) * 0.5 + avg(h, 52) * 0.5) * 52 * (1 - TAX);
  return Math.max(exitValue(g, c, u).got, w * Math.max(0, p) * m + (1 - w) * u.spent * 0.94);
}
export interface Worth {
  units: number;
  hq: number;
  cash: number;
  stakes: number;
  debt: number;
  total: number;
  m: number;
}
export function stakeValue(g: Game, holder: string, id: string, depth = 0): number {
  const c = g.cos[id];
  if (!c || c.dead) return 0;
  const f = stake(c, holder);
  return f * (c.listed !== null ? c.price * c.shares : worthOf(g, c, depth + 1).total * (f > 0.5 ? 1 : 0.88));
}
export function worthOf(g: Game, c: Company, depth = 0, listed = c.listed !== null): Worth {
  let stakes = 0;
  // a daughter is worth to its parent what it would be worth to you, so building a family tree costs nothing
  if (depth < 6) for (const id in c.cost) stakes += stakeValue(g, c.id, id, depth) * (g.cos[id] && stake(g.cos[id], c.id) > 0.5 ? 1 : 0.96);
  const debt = c.books.loans + c.books.tax;
  if (c.ext) {
    const adj = (1 - (g.eco.rate - 0.045) * 5) * (1 + (g.eco.conf - 1) * 0.7);
    const core = Math.max(c.ext.e * c.ext.pe * adj, c.ext.e * 4);
    const cash = Math.max(0, c.books.cash);
    return { units: core, hq: 0, cash, stakes, debt, total: Math.max(1e5, core + cash + stakes - debt), m: c.ext.pe * adj };
  }
  const op = avg(c.wkOp, 26) * 52;
  const m = multiple(g, c.sector, op) * (listed ? 1 : PRIVATE);
  const units = c.units.reduce((t, u) => t + unitValue(g, c, u, m), 0) * (1 + 0.08 * c.brand);
  const hq = -hqRun(g, c) * 52 * (1 - TAX) * m * 0.55 + c.hq.book * 0.5;
  const total = Math.max(units + hq + c.books.cash + stakes - debt, Math.max(0, assets(c.books)) * 0.02 + 500);
  return { units, hq, cash: c.books.cash, stakes, debt, total, m };
}
export const fair = (g: Game, c: Company) => worthOf(g, c).total;
/** What the bank expects the company to be worth on the exchange. */
export const ipoValue = (g: Game, c: Company) => worthOf(g, c, 0, true).total * 0.94;
/** What the whole company costs: market price when listed, estimate otherwise. */
export const cap = (g: Game, c: Company) => (c.listed !== null ? c.price * c.shares : fair(g, c));
export const perShare = (g: Game, c: Company) => cap(g, c) / c.shares;

export function hqRun(g: Game, c: Company): number {
  let run = c.hq.rent;
  for (const f in c.hq.floors) run += HQ_RUN(f, c.hq.floors[f]);
  for (const r in c.hq.exec) run += c.hq.exec[r as 'coo']?.pay ?? 0;
  if (c.ceo) run += c.ceo.pay;
  return run * (groupPerk(g, c, 'cloud') ? 0.85 : 1);
}
import { FLOOR } from './data/offers';
const HQ_RUN = (f: string, l: number) => (l > 0 ? (FLOOR[f]?.run[l - 1] ?? 0) : 0);
export function groupPerk(g: Game, c: Company, perk: string): boolean {
  const b = bossOf(g, c.id);
  if (!b) return false;
  return live(g).some((x) => x.ext?.perk === perk && (x.id === b || bossOf(g, x.id) === b));
}

// ---------- weekly prices ----------
export function setPrice(g: Game, c: Company) {
  if (c.listed === null) return;
  const b = c.ext?.beta ?? 1;
  c.price = Math.max(0.05, (fair(g, c) / c.shares) * Math.exp(c.mood + b * g.eco.bull));
}
/** Large companies grow slower: at three times its old size a company keeps half of its pace. */
export const pace = (c: Company) => Math.min(1, ((FIRM[c.id]?.e ?? c.ext!.e) / c.ext!.e) ** 0.63);
export function marketWeek(g: Game) {
  for (const c of live(g)) {
    if (c.ext) {
      const x = c.ext;
      x.e = Math.max(2e5, x.e * (1 + (x.g * (x.g > 0 ? pace(c) : 1)) / 52 + (g.eco.conf - 1) * 0.004 * x.beta + gauss(g) * x.vol * 0.35));
    }
    if (c.listed !== null) {
      const v = c.ext?.vol ?? 0.019;
      c.mood = clamp(c.mood * 0.955 + gauss(g) * v, -0.7, 0.7);
      setPrice(g, c);
    } else c.price = fair(g, c) / c.shares;
    c.px.push(sig(c.price));
    if (c.px.length > 160) c.px.shift();
    if (g.week % 4 === 0) {
      c.pxl.push(sig(c.price));
      if (c.pxl.length > 520) c.pxl.shift();
    }
  }
}
export const sig = (n: number) => Number(n.toPrecision(5));

// ---------- who pays and who receives ----------
export const purse = (g: Game, who: string) => (who === YOU ? g.you.cash : (g.cos[who]?.books.cash ?? 0));
export const holderName = (g: Game, id: string) => (id === YOU ? g.you.name : id === MARKET ? 'Public shareholders' : (g.cos[id]?.name ?? g.people[id]?.name ?? TYCOON[id]?.name ?? 'An investor'));
function pay(g: Game, who: string, target: string, x: number) {
  if (who === YOU) {
    g.you.cash -= x;
    g.you.cost[target] = (g.you.cost[target] ?? 0) + x;
  } else if (g.cos[who]) book.stakeBuy(g.cos[who], target, x);
  else if (g.people[who]) g.people[who].other -= x;
}
function receive(g: Game, who: string, target: string, part: number, x: number) {
  if (who === YOU) {
    g.you.cash += x;
    if (part > 0.9999) part = 1;
    const was = (g.you.cost[target] ?? 0) * part;
    g.you.cost[target] = (g.you.cost[target] ?? 0) - was;
    if (part === 1) delete g.you.cost[target];
    g.flags.realised = (g.flags.realised ?? 0) + x - was;
    if (x - was > 100) g.flags.soldwell = 1;
  } else if (g.cos[who]) book.stakeSell(g.cos[who], target, part, x);
  else if (g.people[who]) g.people[who].other += x;
}
export const costOf = (g: Game, who: string, id: string) => (who === YOU ? (g.you.cost[id] ?? 0) : (g.cos[who]?.cost[id] ?? 0));
/** Move shares between two holders for money. */
export function transfer(g: Game, c: Company, from: string, to: string, n: number, price: number) {
  const have = c.holders[from] ?? 0;
  // a rest too small to matter goes with the sale
  if (have - n < Math.max(0.5, have * 1e-4) && from !== MARKET) n = have;
  n = Math.min(n, have);
  if (n <= 0) return;
  const total = n * price;
  pay(g, to, c.id, total);
  receive(g, from, c.id, have ? n / have : 1, total);
  c.holders[from] = have - n;
  if (n === have) delete c.holders[from];
  c.holders[to] = (c.holders[to] ?? 0) + n;
}

// ---------- trading on the exchange ----------
export interface Fill {
  n: number;
  avg: number;
  /** money that moves, fee included */
  total: number;
  fee: number;
  after: number;
}
const FEE = 0.0025;
const depth = (g: Game, who: string) => (who === YOU || yours(g, who) ? (g.you.perks.includes('broker') ? 0.85 : 1.7) : 1.7);
/** Shares that are really for sale on the exchange. */
export const onOffer = (c: Company) => Math.max(0, Math.floor((c.holders[MARKET] ?? 0) - c.shares * 0.03));
export function tradeQuote(g: Game, who: string, c: Company, n: number): Fill {
  const k = depth(g, who);
  const x = n / c.shares;
  const gross = (c.price * c.shares * Math.abs(Math.exp(k * x) - 1)) / k;
  const fee = gross * FEE;
  return { n, avg: n ? gross / Math.abs(n) : c.price, total: n > 0 ? gross + fee : gross - fee, fee, after: c.price * Math.exp(k * x) };
}
export function trade(g: Game, who: string, id: string, n: number): string | null {
  const c = g.cos[id];
  if (!c || c.dead || c.listed === null) return 'Not on the exchange';
  n = Math.trunc(n);
  if (!n) return 'Choose how many shares';
  if (n > 0) {
    if (who === c.id || (g.cos[who] && wouldLoop(g, who, id))) return 'A company cannot own its own owner';
    if (n > onOffer(c)) return 'Not that many for sale';
    const q = tradeQuote(g, who, c, n);
    if (q.total > purse(g, who) + 1e-6) return 'Not enough cash';
    pay(g, who, id, q.total);
    c.holders[MARKET] -= n;
    c.holders[who] = (c.holders[who] ?? 0) + n;
  } else {
    const have = c.holders[who] ?? 0;
    n = Math.max(n, -Math.floor(have + 1e-6));
    const q = tradeQuote(g, who, c, n);
    receive(g, who, id, -n / have, q.total);
    c.holders[MARKET] = (c.holders[MARKET] ?? 0) - n;
    c.holders[who] = have + n;
    if (c.holders[who] < 0.5) delete c.holders[who];
  }
  c.mood = clamp(c.mood + depth(g, who) * (n / c.shares), -1.2, 1.4);
  setPrice(g, c);
  if (who === YOU || yours(g, who)) g.stats.trades++;
  checkControl(g, c);
  return null;
}
/** Largest number of shares that the purse can pay for. */
export function affordable(g: Game, who: string, c: Company): number {
  let lo = 0;
  let hi = onOffer(c);
  const money = purse(g, who);
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi + 1) / 2;
    if (tradeQuote(g, who, c, m).total <= money) lo = m;
    else hi = m;
  }
  return Math.floor(lo);
}

// ---------- takeovers ----------
export interface Vote {
  id: string;
  name: string;
  /** shares that this holder has */
  n: number;
  /** part that would be sold at this price, 0..1 */
  yes: number;
}
const need = (g: Game, h: string, c: Company, hunter: string): number => {
  const mineToo = hunter === YOU || yours(g, hunter);
  const hungry = mineToo ? (g.you.perks.includes('raider') ? 0.08 : 0) + (g.cos[hunter] ? floor(g.cos[hunter], 'deals') * 0.02 : 0) : 0;
  const trouble = c.wkOp.length > 12 && avg(c.wkOp, 13) < 0 ? 0.15 : 0;
  if (g.people[h]) return clamp(0.2 + (1 - g.people[h].soft) * 0.62 - (mineToo ? g.people[h].view * 0.14 : 0) - hungry - trouble, 0.12, 0.95);
  return clamp(0.42 - hungry - trouble, 0.15, 0.9);
};
/** How the owners would answer an offer at a premium over today's price. */
export function tenderVotes(g: Game, hunter: string, c: Company, premium: number): Vote[] {
  const out: Vote[] = [];
  for (const h in c.holders) {
    if (h === hunter || c.holders[h] < 1) continue;
    let yes: number;
    if (h === MARKET) {
      const tired = (hunter === YOU || yours(g, hunter)) && g.you.perks.includes('raider') ? 0.07 : 0;
      yes = clamp((premium + tired - 0.05) / 0.42, 0, 0.96);
    } else if (h === YOU || (g.cos[h] && yours(g, h) && (hunter === YOU || yours(g, hunter)))) yes = 1;
    else yes = premium >= need(g, h, c, hunter) ? 1 : 0;
    out.push({ id: h, name: holderName(g, h), n: c.holders[h], yes });
  }
  return out.sort((a, b) => b.n - a.n);
}
export interface TenderResult {
  ok: boolean;
  got: number;
  share: number;
  cost: number;
  msg: string;
}
/** One of your companies needs a deal room before it can bid for others. You can always bid yourself. */
export const canBid = (g: Game, who: string) => who === YOU || !yours(g, who) || floor(g.cos[who], 'deals') > 0 || !!g.cos[who].ext;
/** Offer to every shareholder at once. Only goes through when the buyer ends up with a majority. */
export function tender(g: Game, hunter: string, id: string, premium: number): TenderResult {
  const c = g.cos[id];
  const none = (msg: string): TenderResult => ({ ok: false, got: 0, share: 0, cost: 0, msg });
  if (!c || c.dead) return none('This company no longer exists');
  if (g.cos[hunter] && wouldLoop(g, hunter, id)) return none('A company cannot buy its own owner');
  if (!canBid(g, hunter)) return none(`${g.cos[hunter].name} needs a deal room first`);
  const price = perShare(g, c) * (1 + premium);
  const votes = tenderVotes(g, hunter, c, premium).map((v) => (v.id === MARKET ? { ...v, yes: clamp(v.yes + gauss(g) * 0.05, 0, 0.97) } : v));
  const want = votes.reduce((t, v) => t + v.n * v.yes, 0);
  const have = c.holders[hunter] ?? 0;
  const cost = want * price * 1.01;
  if (cost > purse(g, hunter)) return none('Not enough cash for every share on offer');
  g.flags[`bid_${id}`] = g.week;
  if ((have + want) / c.shares <= 0.5) {
    for (const v of votes) if (g.people[v.id]) g.people[v.id].view = clamp(g.people[v.id].view - 0.15, -1, 1);
    c.mood = clamp(c.mood + 0.05, -0.7, 0.7);
    return { ok: false, got: want, share: (have + want) / c.shares, cost: 0, msg: 'Too few shareholders accepted. The offer lapsed and no money changed hands.' };
  }
  const fee = want * price * 0.01;
  if (hunter === YOU) g.you.cash -= fee;
  else book.expense(g.cos[hunter], 'other', fee);
  for (const v of votes) if (v.yes > 0) transfer(g, c, v.id, hunter, Math.floor(v.n * v.yes), price);
  if (c.listed !== null) {
    c.mood = clamp(Math.log(1 + premium) * 0.7 + c.mood, -0.7, 0.8);
    setPrice(g, c);
  }
  checkControl(g, c);
  return { ok: true, got: want, share: stake(c, hunter), cost, msg: `${holderName(g, hunter)} now holds ${Math.round(stake(c, hunter) * 100)} % of ${c.name}.` };
}
export const bidWait = (g: Game, id: string) => Math.max(0, (g.flags[`bid_${id}`] ?? -99) + 6 - g.week);

/** Ask price of a private owner for the whole stake. */
export function askPrice(g: Game, hunter: string, c: Company, holder: string): number {
  const n = c.holders[holder] ?? 0;
  const mineToo = hunter === YOU || yours(g, hunter);
  const p = g.people[holder];
  const f = 1.1 + (p ? (1 - p.soft) * 0.5 - (mineToo ? p.view * 0.12 : 0) : 0.3) - (mineToo && g.you.perks.includes('charm') ? 0.08 : 0) - (g.cos[hunter] ? [0, 0, 0.06, 0.12][floor(g.cos[hunter], 'deals')] : 0);
  return perShare(g, c) * n * Math.max(0.9, f);
}
/** Offer money for the stake of one owner. Chance to accept depends on how close it is to the ask price. */
export function offerPrivate(g: Game, hunter: string, id: string, holder: string, amt: number): { ok: boolean; msg: string } {
  const c = g.cos[id];
  if (g.cos[hunter] && wouldLoop(g, hunter, id)) return { ok: false, msg: 'A company cannot buy its own owner' };
  if (!canBid(g, hunter)) return { ok: false, msg: `${g.cos[hunter].name} needs a deal room first` };
  if (amt > purse(g, hunter)) return { ok: false, msg: 'Not enough cash' };
  const ask = askPrice(g, hunter, c, holder);
  const r = amt / ask;
  g.flags[`bid_${id}`] = g.week;
  const p = g.people[holder];
  if (r >= 0.995 || rnd(g) < clamp((r - 0.86) * 5, 0, 0.7)) {
    transfer(g, c, holder, hunter, c.holders[holder], amt / c.holders[holder]);
    if (p) p.view = clamp(p.view + 0.2, -1, 1);
    checkControl(g, c);
    return { ok: true, msg: `${holderName(g, holder)} signed. ${c.name} changes hands.` };
  }
  if (p) p.view = clamp(p.view - (r < 0.75 ? 0.2 : 0.05), -1, 1);
  return { ok: false, msg: r < 0.75 ? `${holderName(g, holder)} laughed, then stopped laughing.` : `${holderName(g, holder)} thinks it over and says no. Closer, though.` };
}

/** Called after every change of ownership. New bosses bring order. */
export function checkControl(g: Game, c: Company) {
  if (c.ai && yours(g, c.id)) {
    const q = c.ai.skill;
    c.ai = null;
    c.ceo = makePerson(g, 'ceo', q);
    c.ceo.since = g.week;
    c.ceo.seen = true;
    c.ceo.mood = 0.75;
    c.stance = 'balanced';
    c.budget = 0;
    for (const u of c.units) {
      if (!u.mgr) {
        u.mgr = makePerson(g, 'manager', clamp(q - 0.6, 2, 9));
        u.mgr.seen = true;
        u.mgr.since = g.week;
      }
      u.auto = true;
    }
    g.stats.bought++;
    g.flags[`took_${c.id}`] = g.week;
  } else if (c.ext && yours(g, c.id) && !g.flags[`took_${c.id}`]) {
    g.stats.bought++;
    g.flags[`took_${c.id}`] = g.week;
  } else if (!c.ai && !c.ext && !yours(g, c.id) && (c.holders[YOU] ?? 0) >= 0 && c.units.length) {
    // control lost: the new owners put their own people in charge
    const boss = bossOf(g, c.id);
    c.ai = { skill: c.ceo ? 5.5 : 5, style: 'classic', appetite: 0.4, boss: boss && g.people[boss] ? boss : 'p_merrick', tagline: '' };
  }
}

// ---------- your own companies: capital ----------
/** Put money into a company. With several owners, new shares are issued at fair value. */
export function inject(g: Game, who: string, c: Company, x: number): string | null {
  if (x <= 0 || x > purse(g, who) + 0.01) return 'Not enough cash';
  if (g.cos[who] && wouldLoop(g, who, c.id)) return 'A company cannot own its own owner';
  const only = Object.keys(c.holders).filter((h) => c.holders[h] > 0.5);
  const alone = only.length === 1 && only[0] === who;
  const n = alone ? 0 : x / perShare(g, c);
  pay(g, who, c.id, x);
  book.issue(c, x);
  if (n) {
    c.shares += n;
    c.holders[who] = (c.holders[who] ?? 0) + n;
  }
  return null;
}
/** Move the whole stake from one of your pockets to another. Your own shares can be handed to a company
 *  of yours without any money: it becomes the parent, and you get new shares if you are not its only owner. */
export function moveStake(g: Game, id: string, from: string, to: string): string | null {
  const c = g.cos[id];
  const n = c?.holders[from] ?? 0;
  const own = (h: string) => h === YOU || yours(g, h);
  if (!c || n <= 0 || from === to) return 'Nothing to move';
  if (!own(from) || !own(to)) return 'You need the majority';
  if (g.cos[to] && wouldLoop(g, to, id)) return 'A company cannot own its own owner';
  const v = perShare(g, c) * n;
  if (from !== YOU || to === YOU) {
    if (v > purse(g, to)) return 'Not enough cash';
    transfer(g, c, from, to, n, v / n);
    return null;
  }
  const h = g.cos[to];
  const only = Object.keys(h.holders).filter((x) => h.holders[x] > 0.5);
  const fresh = only.length === 1 && only[0] === YOU ? 0 : v / perShare(g, h);
  // paid with shares: the money goes in and out again in the books
  book.issue(h, v);
  book.stakeBuy(h, id, v);
  g.you.cost[to] = (g.you.cost[to] ?? 0) + (g.you.cost[id] ?? 0);
  delete g.you.cost[id];
  delete c.holders[YOU];
  c.holders[to] = (c.holders[to] ?? 0) + n;
  h.shares += fresh;
  h.holders[YOU] = (h.holders[YOU] ?? 0) + fresh;
  return null;
}
/** Money that can leave the company without hurting it. */
export function spare(c: Company): number {
  const week = Math.max(0, avg(c.wkRev, 6) - avg(c.wkOp, 6));
  return Math.max(0, c.books.cash - c.books.tax - Math.max(4000, week * 2));
}
export function payDividend(g: Game, c: Company, x: number): number {
  x = Math.min(x, Math.max(0, c.books.cash));
  if (x < 1) return 0;
  book.dividend(c, x);
  let toYou = 0;
  for (const h in c.holders) {
    const part = (c.holders[h] / c.shares) * x;
    if (h === YOU) {
      const y = part * (g.you.perks.includes('dividend') ? 1.1 : 1);
      g.you.cash += y;
      g.you.income.div += y;
      toYou = y;
    } else if (g.cos[h]) book.income(g.cos[h], 'divIn', part);
    else if (g.people[h]) g.people[h].other += part;
  }
  return toYou;
}

// ---------- listing ----------
export interface IpoPlan {
  /** new shares as part of the company after listing */
  fresh: number;
  /** part of the shares that existing owners sell */
  old: number;
  /** price compared with the bank's valuation */
  ask: number;
}
export interface IpoStep {
  name: string;
  /** the same as a sentence, for a button that does not work yet */
  need: string;
  ok: boolean;
  now: string;
}
/** What the exchange wants to see before a company may be listed. */
export function ipoSteps(g: Game, c: Company): IpoStep[] {
  let run = 0;
  for (let i = c.quarters.length - 1; i >= 0 && run < 3; i--, run++) {
    const f = c.quarters[i].f;
    if (f.rev + f.extra <= 0 || netQ(f) <= 0) break;
  }
  const v = fair(g, c);
  const wait = Math.max(0, (g.flags[`ipo_${c.id}`] ?? -99) + 13 - g.week);
  const cfo = c.hq.exec.cfo;
  return [
    { name: 'An executive floor', need: 'Needs an executive floor', ok: floor(c, 'exec') > 0, now: floor(c, 'exec') > 0 ? 'Built' : 'Missing' },
    { name: 'A finance chief', need: 'Needs a finance chief', ok: !!cfo, now: cfo?.name ?? 'Nobody yet' },
    { name: 'Three quarters in a row with a profit', need: 'Needs three quarters in a row with a profit', ok: run >= 3, now: `${run} of 3` },
    { name: 'A value of $5M', need: 'Needs a value of at least $5M', ok: v >= 5e6, now: money(v) },
    ...(wait ? [{ name: 'Investors who have calmed down', need: `Investors need ${wait} more weeks to forget the last try`, ok: false, now: `${wait} weeks` }] : []),
  ];
}
export const ipoBlock = (g: Game, c: Company): string[] => (c.listed !== null ? ['Already listed'] : ipoSteps(g, c).filter((x) => !x.ok).map((x) => x.need));
const netQ = (f: Company['wk']) => f.rev + f.extra - f.goods - f.wages - f.rent - f.promo - f.other - f.hq - f.interest - f.dep - f.tax;
/** How many buyers per share the bank expects. Above 1 the listing is full. */
export function ipoDemand(g: Game, c: Company, p: IpoPlan): number {
  const growth = c.quarters.length > 4 ? netQ(c.quarters[c.quarters.length - 1].f) / Math.max(1, netQ(c.quarters[c.quarters.length - 4].f)) - 1 : 0.2;
  return 1.32 + 0.5 * c.brand + clamp(growth, -0.5, 1) * 0.18 + g.eco.bull * 1.2 - (p.ask - 1) * 2.7 - Math.max(0, p.fresh + p.old - 0.25) * 0.7 + (g.you.perks.includes('ipo') ? 0.32 : 0);
}
export interface IpoResult {
  ok: boolean;
  raised: number;
  sold: number;
  open: number;
  close: number;
  demand: number;
  msg: string;
}
export function ipo(g: Game, c: Company, p: IpoPlan): IpoResult {
  const base = ipoValue(g, c);
  const d = ipoDemand(g, c, p) + gauss(g) * 0.1;
  if (d < 0.5) {
    book.expense(c, 'other', Math.min(c.books.cash * 0.5, base * 0.004 + 40e3));
    g.flags[`ipo_${c.id}`] = g.week;
    return { ok: false, raised: 0, sold: 0, open: 0, close: 0, demand: d, msg: 'Hardly anybody ordered shares. The bank called the listing off.' };
  }
  const part = Math.min(1, d);
  // split so that a share costs roughly thirty dollars
  const k = base / 30 / c.shares;
  c.shares *= k;
  for (const h in c.holders) c.holders[h] *= k;
  const price = (base / c.shares) * p.ask;
  const fresh = Math.floor(((c.shares * p.fresh) / (1 - p.fresh)) * part);
  let sold = 0;
  for (const h of Object.keys(c.holders)) {
    if (h === MARKET) continue;
    const n = Math.floor(c.holders[h] * p.old * part);
    if (n > 0) {
      const have = c.holders[h];
      receive(g, h, c.id, n / have, n * price * 0.945);
      c.holders[h] = have - n;
      c.holders[MARKET] = (c.holders[MARKET] ?? 0) + n;
      sold += n * price;
    }
  }
  const raised = fresh * price;
  if (fresh) {
    book.issue(c, raised * 0.945);
    c.shares += fresh;
    c.holders[MARKET] = (c.holders[MARKET] ?? 0) + fresh;
  }
  c.listed = g.week;
  const pop = clamp((d - 1) * 0.42 + gauss(g) * 0.04, -0.28, 0.75);
  const now = fair(g, c) / c.shares;
  c.mood = clamp(Math.log((price * (1 + pop)) / now) - g.eco.bull, -0.7, 0.8);
  setPrice(g, c);
  c.payout = c.payout || 0.2;
  g.stats.ipos++;
  return { ok: true, raised, sold, open: price, close: c.price, demand: d, msg: pop >= 0 ? 'The bell rings and the price jumps.' : 'The bell rings and the price slips.' };
}
/** New shares of a listed company, sold at a small discount. */
export function issueShares(g: Game, c: Company, part: number): number {
  const n = Math.floor(c.shares * part);
  const got = n * c.price * (0.965 - part * 0.5) * 0.98;
  book.issue(c, got);
  c.shares += n;
  c.holders[MARKET] = (c.holders[MARKET] ?? 0) + n;
  c.mood = clamp(c.mood - part * 0.9, -0.7, 0.7);
  setPrice(g, c);
  return got;
}
export function buyback(g: Game, c: Company, n: number): string | null {
  n = Math.min(Math.floor(n), onOffer(c));
  if (n <= 0) return 'No shares on offer';
  const q = tradeQuote(g, c.id, c, n);
  if (q.total > c.books.cash) return 'Not enough cash';
  book.buyback(c, q.total);
  c.shares -= n;
  c.holders[MARKET] -= n;
  c.mood = clamp(c.mood + 1.7 * (n / c.shares), -0.7, 0.9);
  setPrice(g, c);
  checkControl(g, c);
  return null;
}
/** Leave the exchange when nearly everything is in one hand. */
export function squeeze(g: Game, who: string, c: Company): string | null {
  const m = Object.keys(c.holders).filter((h) => h !== who && c.holders[h] > 0);
  const rest = m.reduce((t, h) => t + c.holders[h], 0);
  if (stake(c, who) < 0.9) return 'You need 90 % first';
  const price = perShare(g, c) * 1.05;
  if (rest * price > purse(g, who)) return 'Not enough cash';
  for (const h of m) transfer(g, c, h, who, c.holders[h], price);
  for (const h of Object.keys(c.holders)) if (h !== who) delete c.holders[h];
  c.shares = c.holders[who];
  if (c.listed !== null) c.listed = null;
  c.price = fair(g, c) / c.shares;
  return null;
}
/** Sell part of a private company. There is always a buyer, at a discount. */
export const PRIVATE_SALE = 0.88;
export function sellPrivate(g: Game, who: string, c: Company, part: number, factor = PRIVATE_SALE, buyer?: string): number {
  const n = (c.holders[who] ?? 0) * part;
  const price = perShare(g, c) * factor;
  const rich = buyer ?? Object.keys(g.people).filter((p) => g.people[p].other > n * price * 1.5).sort((a, b) => g.people[b].soft - g.people[a].soft)[g.week % 3] ?? 'p_merrick';
  transfer(g, c, who, rich, n, price);
  checkControl(g, c);
  return n * price;
}

// ---------- mergers ----------
export interface MergePlan {
  /** what happens to other owners of the target */
  cash: number;
  shares: number;
  rebrand: number;
  goodwill: number;
}
export function mergeBlock(g: Game, a: Company, b: Company): string | null {
  if (a.id === b.id) return 'Choose another company';
  if (a.sector !== b.sector) return 'Only companies in the same business can merge. Hold it as a daughter instead.';
  if (!yours(g, a.id) || !yours(g, b.id)) return 'You need the majority in both companies';
  if (wouldLoop(g, a.id, b.id)) return `${b.name} owns part of ${a.name}`;
  if (a.sector === 'airline' && a.units.length && b.units.length) return null;
  return null;
}
export function mergePlan(g: Game, a: Company, b: Company): MergePlan {
  const value = fair(g, b) * 1.08;
  let cash = 0;
  let fresh = 0;
  for (const h in b.holders) {
    if (h === a.id) continue;
    const v = (b.holders[h] / b.shares) * value;
    // people who also own the buyer take shares, everybody else is paid
    if (h === YOU || (g.cos[h] && yours(g, h)) || a.holders[h]) fresh += v;
    else cash += v;
  }
  const rebrand = b.units.length * (({ coffee: 14e3, hotel: 60e3, taxi: 26e3, airline: 260e3 } as Record<string, number>)[a.sector] ?? 0) * (g.you.perks.includes('merge') ? 0.5 : 1);
  return { cash, shares: fresh / perShare(g, a), rebrand, goodwill: 0 };
}
/** B disappears into A: locations, cash, debts, everything. */
export function merge(g: Game, a: Company, b: Company): string | null {
  const no = mergeBlock(g, a, b);
  if (no) return no;
  const plan = mergePlan(g, a, b);
  if (plan.cash + plan.rebrand > a.books.cash + b.books.cash) return 'Not enough cash for the other owners and the new signs';
  const pa = perShare(g, a);
  const value = fair(g, b) * 1.08;
  const own = equity(b.books);
  let paid = a.cost[b.id] ?? 0;
  a.books.stakes -= paid;
  delete a.cost[b.id];
  for (const h in { ...b.holders }) {
    if (h === a.id) continue;
    const v = (b.holders[h] / b.shares) * value;
    if (h === YOU || (g.cos[h] && yours(g, h)) || a.holders[h]) {
      const n = v / pa;
      a.shares += n;
      a.holders[h] = (a.holders[h] ?? 0) + n;
      a.books.paid += v;
      if (h === YOU) {
        g.you.cost[a.id] = (g.you.cost[a.id] ?? 0) + (g.you.cost[b.id] ?? 0);
        delete g.you.cost[b.id];
      } else if (g.cos[h]) {
        g.cos[h].cost[a.id] = (g.cos[h].cost[a.id] ?? 0) + (g.cos[h].cost[b.id] ?? 0);
        delete g.cos[h].cost[b.id];
      }
    } else {
      a.books.cash -= v;
      a.wk.stakeOut += v;
      receive(g, h, b.id, 1, v);
    }
    paid += v;
  }
  const B = b.books;
  const A = a.books;
  A.cash += B.cash;
  A.fixed += B.fixed;
  A.land += B.land;
  A.permits += B.permits;
  A.stakes += B.stakes;
  A.deposits += B.deposits;
  A.goodwill += B.goodwill;
  A.loans += B.loans;
  A.tax += B.tax;
  const over = paid - own;
  if (over >= 0) A.goodwill += over;
  else {
    A.kept -= over;
    a.wk.gain -= over;
  }
  for (const id in b.cost) {
    a.cost[id] = (a.cost[id] ?? 0) + b.cost[id];
    const t = g.cos[id];
    if (t) {
      t.holders[a.id] = (t.holders[a.id] ?? 0) + (t.holders[b.id] ?? 0);
      delete t.holders[b.id];
    }
  }
  a.loans.push(...b.loans);
  const soft = g.you.perks.includes('merge');
  if (a.sector === 'airline' && a.units.length && b.units.length) {
    // one base at the airport: fleets and routes come together
    const x = a.units[0];
    const y = b.units[0];
    if (x.kind === 'airline' && y.kind === 'airline') {
      x.cfg.planes.push(...y.cfg.planes);
      for (const id in y.cfg.routes) {
        const r = y.cfg.routes[id];
        const q = x.cfg.routes[id];
        if (q && q.t === r.t) q.n += r.n;
        else if (!q) x.cfg.routes[id] = r;
        else q.n = Math.max(q.n, r.n);
      }
      x.cfg.gates += y.cfg.gates;
      x.staff.n += Math.round(y.staff.n * 0.8);
      x.book += y.book;
      x.spent += y.spent;
    }
  } else {
    for (const u of b.units) {
      u.co = a.id;
      if (!soft) u.aw *= 0.86;
      a.units.push(u);
    }
  }
  const wa = Math.max(1, avg(a.wkRev, 8));
  const wb = Math.max(1, avg(b.wkRev, 8));
  a.brand = clamp((a.brand * wa + b.brand * wb * (soft ? 1 : 0.6)) / (wa + wb) + 0.03, 0, 1);
  a.hq.done = [...new Set([...a.hq.done, ...b.hq.done])];
  book.expense(a, 'other', plan.rebrand);
  b.units = [];
  b.loans = [];
  b.dead = true;
  g.stats.merged++;
  return null;
}

// ---------- founding ----------
export function founderShares(money: number) {
  return Math.max(1000, Math.round(money / 10));
}
export const newId = (g: Game) => uid(g, 'c');
/** Proposals of a large minority owner to the board. */
export type Proposal = 'payout' | 'grow' | 'lean';
export function proposeChance(g: Game, who: string, c: Company): number {
  const boss = Object.keys(c.holders).find((h) => g.people[h]);
  return clamp(0.12 + stake(c, who) * 1.25 + (boss ? g.people[boss].view * 0.2 : 0) + (g.you.perks.includes('boardroom') ? 0.32 : 0), 0.03, 0.95);
}
export function propose(g: Game, who: string, c: Company, what: Proposal): boolean {
  g.flags[`prop_${c.id}`] = g.week;
  const ok = rnd(g) < proposeChance(g, who, c);
  if (!ok) return false;
  if (what === 'payout') c.payout = clamp(c.payout + 0.15, 0, 0.9);
  if (c.ext) {
    if (what === 'grow') {
      c.ext.g += 0.015;
      c.ext.e *= 0.97;
    }
    if (what === 'lean') {
      c.ext.e *= 1.05;
      c.ext.g -= 0.01;
    }
  } else c.stance = what === 'grow' ? 'growth' : what === 'lean' ? 'profit' : c.stance;
  c.mood = clamp(c.mood + 0.03, -0.7, 0.7);
  return true;
}
export { FIRM };
