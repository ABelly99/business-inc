import { SITES } from '../src/city/grid';
import * as A from '../src/sim/actions';
import { borrow, creditLeft, LOANS, mortgageLeft, repay } from '../src/sim/bank';
import { assets } from '../src/sim/core';
import { CAMPAIGNS, CARS, CITIES, FLOORS, LABS, PLANES, PRODUCTS, PROMOS } from '../src/sim/data/offers';
import { HOMES, ITEMS, PROJECTS } from '../src/sim/data/life';
import { draft, freeSites, startLab } from '../src/sim/delegate';
import { hints } from '../src/sim/advice';
import { newGame } from '../src/sim/game';
import { nextWeek } from '../src/sim/week';
import { answer } from '../src/sim/events';
import { choosePerk } from '../src/sim/goals';
import * as M from '../src/sim/market';
import { live, mine, YOU, yours } from '../src/sim/own';
import type { Game, Industry, Lvl, Role } from '../src/sim/types';
import { pledge } from '../src/sim/year';

/** Assets must always equal debts plus equity, and every number must be a number. */
export function audit(g: Game): string | null {
  for (const c of live(g)) {
    const b = c.books;
    const gap = assets(b) - b.loans - b.tax - b.paid - b.kept;
    if (!(Math.abs(gap) <= 1 + Math.abs(assets(b)) * 1e-6)) return `week ${g.week}: the books of ${c.name} are off by ${gap}`;
    if (!Number.isFinite(c.price) || c.price <= 0) return `week ${g.week}: price of ${c.name} is ${c.price}`;
    const held = Object.values(c.holders).reduce((x, y) => x + y, 0);
    if (Math.abs(held / c.shares - 1) > 1e-6) return `week ${g.week}: holders of ${c.name} own ${held} of ${c.shares} shares`;
    for (const h in c.holders) if (c.holders[h] < -1e-6) return `week ${g.week}: ${h} holds a negative number of ${c.name}`;
    const owed = c.loans.reduce((t, l) => t + l.left, 0);
    if (Math.abs(owed - b.loans) > 2 + b.loans * 1e-6) return `week ${g.week}: loans of ${c.name} are ${owed}, the books say ${b.loans}`;
    const paid = Object.values(c.cost).reduce((x, y) => x + y, 0);
    if (Math.abs(paid - b.stakes) > 2 + b.stakes * 1e-6) return `week ${g.week}: stakes of ${c.name} cost ${paid}, the books say ${b.stakes}`;
    for (const u of c.units) {
      if (u.co !== c.id) return `week ${g.week}: ${u.id} thinks that it belongs to ${u.co}`;
      for (const v of [u.aw, u.cond, u.book, u.rent, ...u.r4, u.staff.n, u.staff.morale, u.staff.skill]) if (!Number.isFinite(v)) return `week ${g.week}: ${u.site} of ${c.name} has a broken number`;
      if (u.last && !Number.isFinite(u.last.profit)) return `week ${g.week}: profit of ${u.site} is ${u.last.profit}`;
    }
  }
  if (!Number.isFinite(g.you.cash) || g.you.cash < -1) return `week ${g.week}: your cash is ${g.you.cash}`;
  return null;
}

/** A small random generator of its own, so that a failing run can be repeated. */
export function dice(seed: number) {
  let s = seed >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { r, pick: <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)], yes: (p: number) => r() < p };
}

/** Presses random buttons. Everything must either work or politely refuse. */
export function monkey(g: Game, d: ReturnType<typeof dice>, log: (t: string) => void = () => {}, seen: Record<string, [number, number]> = {}) {
  const own = mine(g);
  const act = (name: string, f: () => unknown) => {
    log(name);
    const r = f();
    const no = typeof r === 'string' || r === false || r === 0 || (typeof r === 'object' && r !== null && 'ok' in r && !r.ok);
    seen[name] ??= [0, 0];
    seen[name][no ? 1 : 0]++;
  };
  const look = { name: `Firm ${g.week} ${Math.floor(d.r() * 1e6)}`, color: 0x336699, glyph: 'coffee' as const };
  if (own.length < 2 || d.yes(0.05)) act('found', () => A.found(g, d.yes(0.75) || !own.length ? YOU : d.pick(own).id, look, d.pick(['coffee', 'hotel', 'taxi', 'airline', 'holding'] as const), 5000 + d.r() * 600e3));
  for (const c of own) {
    if (c.dead) continue;
    if (c.ext) {
      if (d.yes(0.05)) act('steer', () => A.steer(g, c, d.pick(['growth', 'balanced', 'profit'] as const)));
      if (d.yes(0.05)) act('special ext', () => A.special(g, c, A.spareOf(c) * d.r()));
      continue;
    }
    if (d.yes(0.5) && c.sector !== 'holding') {
      const s = d.pick(freeSites(g, c.sector as Industry));
      if (s) act(`open ${c.sector}`, () => {
        const u = draft(g, c, s.id, c.sector as Industry, d.pick(['premium', 'cheap', 'classic'] as const));
        if (u.kind === 'hotel' && d.yes(0.5)) u.cfg.rooms = Math.round(u.cfg.rooms * 0.6);
        return A.openLocation(g, c, u);
      });
    }
    for (const u of c.units) {
      hints(g, c, u);
      if (d.yes(0.3)) act('act', () => A.act(g, u, d.pick(A.ACTS).id));
      if (d.yes(0.2)) act('staff', () => A.tune(u, 'staff', u.staff.n + d.pick([-1, 1])) ?? A.tune(u, 'wage', 0.5 + d.r() * 1.4));
      if (d.yes(0.2)) act('promo', () => A.setPromo(u, d.pick(PROMOS[u.kind]).id, d.pick([0, 1, 2, 3] as Lvl[])));
      if (d.yes(0.05)) act('auto', () => A.setAuto(u, d.yes(0.5)));
      if (!u.mgr && d.yes(0.2) && g.pool.length) act('hire manager', () => A.hireManager(g, c, u, d.pick(g.pool).id));
      if (u.mgr && d.yes(0.02)) act('fire manager', () => A.fireManager(g, c, u));
      if (u.mgr && d.yes(0.05)) act('pay', () => A.setPay(u.mgr!, u.mgr!.pay * (0.6 + d.r() * 0.8)));
      if (d.yes(0.05)) act('fix', () => A.fixUp(c, u));
      if (d.yes(0.015)) {
        act('sell location', () => A.sellLocation(g, c, u));
        continue;
      }
      if (u.kind === 'coffee') {
        if (d.yes(0.2)) act('menu', () => A.toggleMenu(u, d.pick(PRODUCTS).id));
        if (d.yes(0.05)) act('remodel', () => A.remodel(c, u, d.pick([1, 2, 3, 4, 5]), d.pick(['corner', 'loft', 'green', 'express', 'grand'])));
        if (d.yes(0.05)) act('machine', () => A.buyMachine(c, u, d.pick([1, 2, 3, 4])));
        if (d.yes(0.2)) act('price', () => A.tune(u, d.pick(['price', 'beans', 'hours'] as const), d.r() * 2));
      } else if (u.kind === 'hotel') {
        if (d.yes(0.2)) act('rate', () => A.tune(u, 'rate', 60 + d.r() * 700));
        if (d.yes(0.1)) act('amenity', () => A.buyAmenity(c, u, d.pick(['breakfast', 'gym', 'bar', 'spa', 'roof'])));
        if (d.yes(0.03)) act('drop amenity', () => A.dropAmenity(u, d.pick(['breakfast', 'gym'])));
        if (d.yes(0.03)) act('restar', () => A.restar(c, u, d.pick([2, 3, 4, 5])));
        if (d.yes(0.05)) act('rooms', () => A.addRooms(c, u, 4));
      } else if (u.kind === 'taxi') {
        if (d.yes(0.2)) act('fare', () => A.tune(u, d.pick(['fare', 'split'] as const), d.r() * 2) ?? A.setSurge(u, d.yes(0.5)) ?? A.setFocus(u, d.pick(['all', 'biz', 'air', 'night'])));
        if (d.yes(0.2)) act('cars', () => A.buyCars(g, c, u, d.pick(CARS.filter((m) => !m.lab)).id, d.pick([1, 2, 4])));
        if (d.yes(0.1)) act('sell cars', () => A.sellCars(g, c, u, d.pick(Object.keys(u.cfg.fleet)), 1));
      } else {
        if (d.yes(0.1)) act('cabin', () => A.tune(u, d.pick(['cabin', 'lounge'] as const), d.r() * 3));
        if (d.yes(0.1)) act('lease', () => A.leasePlane(g, c, u, d.pick(PLANES).id));
        if (d.yes(0.02)) act('buy plane', () => A.buyPlane(g, c, u, 'prop'));
        if (d.yes(0.05)) act('drop plane', () => A.dropPlane(c, u, d.pick(u.cfg.planes).id));
        if (d.yes(0.3)) act('route', () => A.openRoute(g, u, d.pick(CITIES).id, d.pick(u.cfg.planes).t, d.pick([2, 5, 9]), 0.8 + d.r() * 0.6));
        if (d.yes(0.1) && Object.keys(u.cfg.routes).length) act('drop route', () => A.dropRoute(u, d.pick(Object.keys(u.cfg.routes))));
        if (d.yes(0.1)) act('gates', () => A.setGates(c, u, d.pick([1, 2, 3])));
      }
    }
    if (c.dead) continue;
    if (d.yes(0.1)) act('hq', () => A.moveHq(g, c, d.pick(SITES.filter((s) => s.kind === 'office')).id));
    if (d.yes(0.3)) act('floor', () => A.buyFloor(c, d.pick(FLOORS).id));
    if (d.yes(0.02)) act('drop floor', () => A.dropFloor(c, d.pick(FLOORS).id));
    if (d.yes(0.2) && g.heads.length) act('hire executive', () => A.hireExec(g, c, d.pick(g.heads).id));
    if (d.yes(0.02)) act('fire executive', () => A.fireExec(g, c, d.pick(['coo', 'cfo', 'cmo', 'cpo', 'cdo', 'ceo'] as Role[])));
    if (d.yes(0.03)) act('promote', () => A.promote(c, d.pick(['coo', 'cfo'] as Role[])));
    if (d.yes(0.1)) act('lab', () => startLab(g, c, d.pick(LABS.filter((l) => l.ind === c.sector).length ? LABS.filter((l) => l.ind === c.sector) : LABS).id));
    if (d.yes(0.1)) act('campaign', () => A.setCampaign(c, d.pick(CAMPAIGNS).id, d.pick([0, 1, 2, 3] as Lvl[])));
    if (d.yes(0.1)) act('stance', () => A.setStance(c, d.pick(['growth', 'balanced', 'profit'] as const)));
    if (d.yes(0.1)) act('budget', () => A.setBudget(c, A.spareOf(c) * d.r()) ?? A.setPayout(c, d.r()) ?? A.setFree(c, d.pick(['coo', 'cfo'] as Role[]), d.yes(0.5)));
    if (d.yes(0.1)) act('salary', () => A.setSalary(c, d.r() * 6000));
    if (d.yes(0.15)) act('borrow', () => { const k = d.pick(LOANS); return borrow(g, c, k, creditLeft(g, c, k) * d.r()); });
    if (d.yes(0.05) && c.loans.length) act('repay', () => { const l = d.pick(c.loans); return repay(g, c, l.id, l.left * d.r()); });
    if (d.yes(0.1)) act('special', () => A.special(g, c, A.spareOf(c) * d.r()));
    if (d.yes(0.1)) act('inject', () => M.inject(g, YOU, c, g.you.cash * d.r() * 0.5));
    if (d.yes(0.3) && !M.ipoBlock(g, c).length) act('ipo', () => M.ipo(g, c, { fresh: 0.05 + d.r() * 0.3, old: d.r() * 0.3, ask: 0.8 + d.r() * 0.5 }));
    if (c.listed !== null && d.yes(0.05)) act('issue', () => M.issueShares(g, c, 0.02 + d.r() * 0.1));
    if (c.listed !== null && d.yes(0.05)) act('buyback', () => M.buyback(g, c, c.shares * 0.02));
    if (d.yes(0.02)) act('squeeze', () => M.squeeze(g, YOU, c));
    if (d.yes(0.01) && !c.listed) act('sell part', () => M.sellPrivate(g, YOU, c, d.r() * 0.4));
    const other = d.pick(own);
    if (other && !other.dead && !c.dead && d.yes(0.05)) act('merge', () => M.merge(g, c, other));
  }
  const all = live(g).filter((c) => c.listed !== null);
  const who = d.yes(0.6) || !own.length ? YOU : d.pick(own).id;
  if (d.yes(0.5)) act('trade', () => { const c = d.pick(all); return M.trade(g, who, c.id, d.yes(0.6) ? M.affordable(g, who, c) * d.r() * 0.5 : -(c.holders[who] ?? 0) * d.r()); });
  if (d.yes(0.1)) act('tender', () => M.tender(g, who, d.pick(live(g).filter((c) => !yours(g, c.id))).id, d.r() * 0.8));
  if (d.yes(0.1)) act('private offer', () => { const c = d.pick(live(g).filter((x) => x.listed === null && !yours(g, x.id))); const h = c && Object.keys(c.holders).find((x) => x !== YOU); return c && h ? M.offerPrivate(g, who, c.id, h, M.askPrice(g, who, c, h) * (0.7 + d.r() * 0.5)) : 0; });
  if (d.yes(0.05)) act('propose', () => M.propose(g, YOU, d.pick(all), d.pick(['payout', 'grow', 'lean'] as const)));
  if (d.yes(0.1)) act('home', () => A.buyHome(g, d.pick(HOMES).id));
  if (d.yes(0.03)) act('sell home', () => A.sellHome(g, d.pick(HOMES).id));
  if (d.yes(0.1)) act('item', () => A.buyItem(g, d.pick(ITEMS).id));
  if (d.yes(0.03)) act('sell item', () => A.sellItem(g, d.pick(ITEMS).id));
  if (d.yes(0.05)) act('mortgage', () => A.mortgage(g, d.yes(0.5) ? mortgageLeft(g) * d.r() : -g.you.debt * d.r()));
  if (d.yes(0.05)) act('gift', () => A.give(g, d.pick(PROJECTS).id));
  if (d.yes(0.1)) act('fund', () => A.fund(g, d.yes(0.6) ? g.you.cash * d.r() * 0.3 : -g.you.fund * g.eco.fund * d.r()));
  if (d.yes(0.2)) act('meet', () => A.meet(g, d.pick(['press', 'scout', 'owner', 'bank'] as const), own[0] ?? null, d.pick(Object.keys(g.people))));
  for (const m of g.inbox) if (m.opts && !m.done && d.yes(0.6)) act(`answer ${m.ev}`, () => answer(g, m.id, Math.floor(d.r() * m.opts!.length)));
  while (g.you.offer?.length) choosePerk(g, d.pick(g.you.offer));
  if (g.vows && d.yes(0.5)) act('promise', () => pledge(g, d.pick([...g.vows!.map((v) => v.k), null])));
}

/** Plays for some years and stops at the first broken number. `rich` refills the wallet, so that the big deals are tried as well. */
export function frenzy(seed: number, start: string, weeks: number, rich = 0): Game {
  const g = newGame({ name: 'Monkey', face: 1, start, seed: seed * 13 + 1 });
  const d = dice(seed);
  let last: string[] = [];
  const check = (when: string) => {
    const bad = audit(g);
    if (bad) throw new Error(`${bad} (${when}, after ${last.slice(-10).join(', ')})`);
  };
  for (let i = 0; i < weeks; i++) {
    last = [];
    if (rich && i % 10 === 0) g.you.cash = Math.max(g.you.cash, rich);
    monkey(g, d, (t) => last.push(t));
    check('playing');
    nextWeek(g);
    check('next week');
  }
  return g;
}
