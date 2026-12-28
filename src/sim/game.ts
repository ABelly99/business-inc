/** Builds a new world: the city as it is before you arrive. */
import { SITE } from '../city/grid';
import { autoUnit, fly, network, startStaff } from './auto';
import { quote, uid } from './core';
import { STARTS } from './data/life';
import { FIRMS, RIVALS, TYCOONS } from './data/world';
import type { FirmDef, RivalDef } from './data/world';
import { starters } from './advice';
import { free, letOut } from './streets';
import { draft } from './delegate';
import { weatherFor } from './economy';
import { around, evalUnit, firstYear, mature } from './eval';
import { addCompany, emptyGame, newCompany, you0 } from './make';
import { fair, setPrice, sig, worthOf } from './market';
import { skipReached } from './goals';
import { live, MARKET } from './own';
import { refreshPools } from './people';
import { clamp, gauss, ri, rr } from './rng';
import { mail, news } from './say';
import type { Company, Game, UnitOf } from './types';
import { startYear } from './year';

export interface NewGame {
  name: string;
  face: number;
  start: string;
  seed: number;
}
const percent = (h: Record<string, number>, shares: number) => Object.fromEntries(Object.entries(h).filter(([, v]) => v > 0).map(([k, v]) => [k, (v / 100) * shares]));

function firm(g: Game, d: FirmDef) {
  const value = d.e * d.pe;
  const shares = Math.max(1e5, Math.round(value / (20 + ((d.name.length * 37) % 130)) / 1000) * 1000);
  const c = addCompany(g, newCompany({ id: d.id, name: d.name, sector: d.sector, color: d.color, glyph: d.glyph, tick: d.tick }, -ri(g, 700, 4000), shares, percent(d.holders, shares)));
  c.ext = { e: d.e, g: d.g, vol: d.vol, beta: d.beta, pe: d.pe, perk: d.perk };
  c.payout = d.payout;
  c.brand = 0.6;
  c.trust = 0.8;
  const b = c.books;
  b.cash = d.e * 0.3;
  b.fixed = d.e * 5.4;
  b.loans = d.e * 1.1;
  b.paid = d.e * 1.8;
  b.kept = b.cash + b.fixed - b.loans - b.paid;
  c.loans = [{ id: uid(g, 'l'), name: 'Company bonds', left: b.loans, rate: 0, weeks: 1e6, pay: 0 }];
  c.listed = d.listed ? -ri(g, 200, 2600) : null;
  return c;
}
function rival(g: Game, d: RivalDef): Company {
  const c = addCompany(g, newCompany({ id: d.id, name: d.name, sector: d.sector, color: d.color, glyph: d.glyph, tick: d.tick }, -ri(g, 150, 1200), 1e6, percent(d.holders, 1e6)));
  c.ai = { ...d.plan };
  c.trust = 0.6;
  c.brand = clamp(0.2 + d.plan.skill * 0.035 + d.sites.length * 0.012, 0, 0.7);
  const put = (site: string, planes?: string[]) => {
    const u = draft(g, c, site, d.sector, d.plan.style);
    if (u.kind === 'airline' && planes) {
      u.cfg.planes = planes.map((t) => ({ id: uid(g, 'a'), t, own: false, cond: rr(g, 0.7, 1) }));
      u.cfg.routes = {};
      u.staff.n = startStaff(g, c, u);
    }
    if (u.kind === 'taxi') {
      const m = Object.keys(u.cfg.fleet)[0];
      u.cfg.fleet = { [m]: Math.round(SITE[site].size * rr(g, 0.45, 0.8)) };
      u.staff.n = startStaff(g, c, u);
    }
    u.staff.skill = clamp(0.3 + d.plan.skill * 0.05, 0.3, 0.8);
    u.staff.wage = 1.05;
    u.aw = 0.5 + d.plan.skill * 0.03;
    u.r4 = [3, 3, 3, 3].map((x) => x + (d.plan.skill - 6) * 0.12);
    u.cond = rr(g, 0.65, 1);
    u.opened = -ri(g, 30, 400);
    const q = quote(null, site, d.sector, u.cfg, g.eco.permit);
    u.spent = q.total;
    for (const x of q.bill) {
      const v = x.acct === 'fixed' ? x.amt * 0.65 : x.amt;
      c.books[x.acct] += v;
      if (x.acct === 'fixed') u.book += v;
    }
    c.units.push(u);
  };
  if (d.sector === 'airline') put('jfk', d.sites);
  else for (const s of d.sites) put(s);
  return c;
}
/** A believable past for the price chart, ending at today's price. */
function past(g: Game, c: Company) {
  const vol = c.ext?.vol ?? 0.02;
  const drift = ((c.ext?.g ?? 0.04) + 0.02) / 52;
  const n = 160;
  const m = 130;
  let p = c.price;
  const px = [sig(p)];
  for (let i = 1; i < n; i++) {
    p *= Math.exp(-drift + gauss(g) * vol * 1.05);
    px.push(sig(p));
  }
  c.px = px.reverse();
  const long = [];
  for (let i = 0; i < n; i += 4) long.push(px[n - 1 - i]);
  p = c.px[0];
  for (let i = 0; i < m; i++) {
    p *= Math.exp(-drift * 4 + gauss(g) * vol * 2.1);
    long.push(sig(p));
  }
  c.pxl = long.reverse();
}

export function newGame(o: NewGame, step: (p: number) => void = () => {}): Game {
  const s = STARTS.find((x) => x.id === o.start) ?? STARTS[0];
  const g = emptyGame(o.seed, you0(o.name.trim() || 'Boss', o.face, s.id, s.cash));
  if (s.perk) g.you.perks.push(s.perk);
  for (const t of TYCOONS) g.people[t.id] = { id: t.id, name: t.name, face: ri(g, 0, 1e6), other: t.other, soft: t.soft, view: 0, line: t.line };
  for (const f of FIRMS) firm(g, f);
  const rivals = RIVALS.map((r) => rival(g, r));
  // let the rivals find their place in the market
  const all = rivals.flatMap((c) => c.units.map((u) => ({ c, u })));
  for (const { c, u } of all) u.last = evalUnit(g, c, u);
  for (let k = 0; k < 2; k++) {
    for (const [i, { c, u }] of all.entries()) {
      const q = c.ai?.skill ?? 5;
      if (u.kind === 'airline') fly(g, u as UnitOf<'airline'>, network(g, c, u, u.cfg.planes, q).routes);
      autoUnit(g, c, u, { people: q, product: q, promo: q, numbers: q }, 'balanced', {});
      const ar = around(g, c, u);
      mature(g, c, u, 6, ar);
      u.last = evalUnit(g, c, u, ar);
      step((k * all.length + i + 1) / (all.length * 2));
    }
  }
  for (const c of rivals) {
    let [rev, op] = [0, 0];
    for (const u of c.units) {
      // the year behind them, not just this snowy week
      const e = firstYear(g, c, u, u.book, 0);
      rev += e.rev;
      op += e.profit;
      for (let i = 0; i < 26; i++) {
        const k = 1 + gauss(g) * 0.05;
        u.hist.push({ r: Math.round(e.rev * k), p: Math.round(e.profit + e.rev * (k - 1) * 0.6), v: Math.round(e.vol * k) });
      }
    }
    op -= rev * 0.035;
    for (let i = 0; i < 26; i++) {
      c.wkRev.push(rev * (1 + gauss(g) * 0.03));
      c.wkOp.push(op * 0.76);
      c.wkNet.push(op * 0.76);
    }
    const b = c.books;
    b.loans = (b.fixed + b.land * 0.7) * 0.3;
    b.cash = rev * rr(g, 5, 9) + 15e4;
    b.paid = (b.fixed + b.land + b.permits + b.deposits) * 0.5;
    b.kept = b.cash + b.fixed + b.land + b.permits + b.deposits - b.loans - b.paid;
    if (b.loans > 0) c.loans = [{ id: uid(g, 'l'), name: 'Expansion loan', left: b.loans, rate: 0.06, weeks: 400, pay: b.loans / 400 }];
  }
  // shares that companies hold in each other
  for (const c of live(g)) {
    for (const h in c.holders) {
      const o2 = g.cos[h];
      if (!o2) continue;
      const v = (c.holders[h] / c.shares) * fair(g, c) * 0.6;
      o2.cost[c.id] = v;
      o2.books.stakes += v;
      o2.books.kept += v;
    }
  }
  const def = Object.fromEntries(RIVALS.map((r) => [r.id, r]));
  // first a price for everybody, then again with the shares they hold in each other
  for (const c of live(g)) if (c.ai && def[c.id]?.listed) c.listed = -ri(g, 60, 700);
  for (let k = 0; k < 2; k++) for (const c of live(g)) c.price = fair(g, c) / c.shares;
  for (const c of live(g)) {
    // a share should cost something between five and three hundred dollars
    if (c.ai) {
      const target = rr(g, 14, 90);
      const k = worthOf(g, c).total / target / c.shares;
      c.shares *= k;
      for (const h in c.holders) c.holders[h] *= k;
      c.payout = c.listed === null ? 0.2 : 0.3;
    }
    c.mood = gauss(g) * 0.08;
    if (c.listed !== null) setPrice(g, c);
    else c.price = fair(g, c) / c.shares;
    past(g, c);
    c.holders[MARKET] = c.holders[MARKET] ?? 0;
    if (!c.holders[MARKET]) delete c.holders[MARKET];
  }
  let f = 100;
  const px = [100];
  for (let i = 1; i < 120; i++) {
    f *= Math.exp(-0.0013 + gauss(g) * 0.011);
    px.push(sig(f));
  }
  g.eco.fundPx = px.reverse();
  g.nextWeather = weatherFor(g, 1);
  g.weather = 'snow';
  refreshPools(g, true);
  letOut(g);
  for (const [i, id] of starters(g).entries()) {
    free(g, id);
    g.flags[`mark_${id}`] = i + 1;
  }
  mail(g, {
    from: 'Ruth', role: 'Ran a diner for forty years', face: 4, title: 'So, you really quit', tone: 'good',
    body: 'Good. Nobody gets rich carrying other people’s trays. Take the small corner first, not the pretty one. Count the people who walk past, not the likes. I marked three addresses for you. Call me when the first week is over.',
  });
  news(g, 'city', 'Snow, and nobody minds', 'Central Park belongs to the sledges. Cafés sell hot chocolate faster than they can stir it.');
  news(g, 'business', 'Who will feed, drive and house this city?', 'New York starts the year with more visitors than beds, and more cabs than patience.');
  g.papers = [{ w: 0, items: [...g.news] }];
  skipReached(g);
  startYear(g);
  return g;
}
