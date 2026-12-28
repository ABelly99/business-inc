/** One week in New York: everything that happens after you press the button. */
import { SITE } from '../city/grid';
import { creditLeft, emergency, loansWeek, mortgageLeft } from './bank';
import { patience } from './coach';
import { addFlow, avg, book, closeUnit, flow0, netOf, opOf } from './core';
import { ROLES } from './data/people';
import { CAMPAIGNS, LAB } from './data/offers';
import { NEWCOMERS } from './data/world';
import { campCost, invest, logCo, renovateCost, rivalWeek, say, staffWork, wearWeek } from './delegate';
import { cityWeek, ecoWeek, fundWeek, PHASE_NAMES, weatherFor } from './economy';
import { around, costSum, crowd, drift, evalUnit, floor } from './eval';
import { eventWeek, overdue } from './events';
import { gainXp, GOAL, pickAim, titleOf } from './goals';
import { addCompany, newCompany } from './make';
import { checkControl, fair, groupPerk, hqRun, marketWeek, pace, payDividend, sellPrivate, sig, spare, trade } from './market';
import { live, mine, MARKET, stake, YOU, yours } from './own';
import { fullName, personWeek, refreshPools } from './people';
import { chance, clamp, gauss, pick, ri, rr } from './rng';
import { mail, money, news, pct, people } from './say';
import { livingCost, richList, worth } from './wealth';
import { headlines, paper } from './news';
import { comeFree, strong } from './streets';
import type { Company, Game, Industry, Person, Unit, UnitEval, WeekReport } from './types';
import { because, skyLine } from './why';
import { reached, yearWeek } from './year';

export const TAX = 0.24;
const KINDS: Industry[] = ['coffee', 'hotel', 'taxi', 'airline'];
const MARGIN: Record<string, number> = { tech: 0.24, energy: 0.12, bank: 0.3, retail: 0.055, media: 0.09, food: 0.11, property: 0.35, motor: 0.06, aero: 0.09, health: 0.08, leisure: 0.12, holding: 0.4 };
/** How well one place carries the name of a company through the city. An airline has one for every city it flies to. */
const SIGNS = { coffee: 1, hotel: 2, taxi: 1.8, airline: 1 };
/** What the calendar does to a business, said in the week in which it begins (week of the year). */
const SEASONS: Record<number, [Industry[], string]> = {
  0: [['hotel', 'airline'], 'The holidays are over: rooms and seats are emptier until mid-February'],
  1: [['coffee'], 'Cold weeks ahead: cafés earn least from January to March, and most in summer'],
  17: [['coffee'], 'It gets warm: cold brew and smoothies sell better until autumn'],
  21: [['hotel', 'airline'], 'Summer visitors are coming: more demand for rooms and flights'],
  40: [['coffee'], 'The evenings get cold: hot chocolate and tea are back'],
  45: [['hotel', 'airline'], 'The holiday season starts: rooms and seats fill up until New Year'],
};
/** who needs which kind of address */
const SPOT: Record<string, Industry> = { shop: 'coffee', lot: 'hotel', garage: 'taxi' };
const push = (a: number[], v: number, n: number) => {
  a.push(sig(v));
  if (a.length > n) a.shift();
};

/** Everything that a location earned and spent goes into the books of its company. */
function settle(c: Company, u: Unit, e: UnitEval) {
  book.income(c, 'rev', e.rev - e.extra);
  if (e.extra) book.income(c, 'extra', e.extra);
  book.expense(c, 'goods', e.cost.goods);
  book.expense(c, 'wages', e.cost.wages + e.cost.mgr);
  book.expense(c, 'rent', e.cost.rent);
  book.expense(c, 'promo', e.cost.promo);
  book.expense(c, 'other', e.cost.other);
  const w = Math.min(u.book, e.cost.dep);
  if (w > 0) {
    book.wear(c, w);
    u.book -= w;
  }
}
/** Small surprises: no two weeks are the same. */
function shake(g: Game, e: UnitEval) {
  const k = clamp(1 + gauss(g) * 0.028, 0.92, 1.08);
  e.vol *= k;
  e.rev *= k;
  e.extra *= k;
  e.cost.goods *= k;
  for (const s of e.seg) s.n *= k;
  if (e.routes) for (const r of Object.values(e.routes)) {
    r.pax *= k;
    r.rev *= k;
    r.profit = r.rev - r.cost;
  }
  e.profit = e.rev - costSum(e.cost);
}

function unitsWeek(g: Game) {
  const todo: { c: Company; u: Unit; e: UnitEval; healthy: boolean }[] = [];
  for (const c of live(g)) {
    for (const u of c.units) {
      if (u.build > 0) {
        u.build--;
        if (u.build === 0) {
          u.opened = g.week;
          if (!c.ai && g.you.perks.includes('word')) u.aw = 0.45;
          if (yours(g, c.id)) {
            g.flags.openings = (g.flags.openings ?? 0) + 1;
            say(g, u, 'Opened the doors', '');
          }
        } else {
          // the landlord is paid from the first day
          const e = evalUnit(g, c, u, { comp: [], link: 0, perks: new Set(), tired: 0 });
          book.expense(c, 'rent', e.cost.rent);
          continue;
        }
      }
      const ar = around(g, c, u);
      const e = evalUnit(g, c, u, ar);
      shake(g, e);
      todo.push({ c, u, e, healthy: ar.perks.has('health') });
    }
  }
  for (const { c, u, e, healthy } of todo) {
    u.last = e;
    settle(c, u, e);
    drift(g, c, u, e, 1, healthy);
    wearWeek(c, u);
    u.hist.push({ r: Math.round(e.rev), p: Math.round(e.profit), v: Math.round(e.vol) });
    if (u.hist.length > (c.ai ? 26 : 78)) u.hist.shift();
    if (c.ai) e.why = [];
    u.total += e.profit;
    u.red = e.profit < 0 ? u.red + 1 : 0;
    u.act = [];
    u.fx = u.fx.filter((f) => f.until >= g.week);
    if (u.kind === 'airline' && e.routes) for (const id in u.cfg.routes) {
      const r = u.cfg.routes[id];
      const x = e.routes[id];
      if (x) Object.assign(r, { pax: Math.round(x.pax), lf: sig(x.lf), rev: Math.round(x.rev), profit: Math.round(x.profit) });
    }
    if (yours(g, c.id)) g.stats.served[u.kind] += e.vol;
  }
}

const leaving = (g: Game, c: Company, p: Person, u: Unit | null, what: 'warn' | 'quit') => {
  const place = u ? SITE[u.site].name : c.name;
  if (what === 'warn') {
    mail(g, {
      from: p.name, role: `${ROLES[p.role].name}, ${place}`, face: p.face, title: 'I am thinking about leaving', tone: 'bad', ev: 'leaving', due: g.week + 4,
      body: `“${p.why ?? 'I want something new'}. I wanted to tell you before I decide. You have four weeks.”`,
      d: { c: c.id, u: u?.id ?? '', r: p.role, p: p.id },
      opts: [{ label: `Raise the pay to ${money(Math.round((p.pay * 1.12) / 10) * 10)}`, hint: `Now ${money(p.pay)} a week` }, { label: `Bonus of ${money(p.pay * 5)}`, hint: 'Helps for a while' }, { label: 'Let them go', hint: 'You need somebody new' }],
    });
    return;
  }
  if (u) {
    u.mgr = null;
    u.auto = false;
    say(g, u, `${p.name} left`, '');
  } else if (p.role === 'ceo') c.ceo = null;
  else delete c.hq.exec[p.role];
  mail(g, { from: 'People team', role: c.name, face: 6, title: `${p.name} has left ${place}`, body: u ? 'The keys are on the counter. Until you find somebody new, the place is yours to run.' : 'The office is empty. The decisions are yours again until you hire somebody.', tone: 'bad', go: u ? `unit:${u.id}` : `hq:${c.id}` });
};
function peopleWeek(g: Game, c: Company) {
  const care = yours(g, c.id);
  for (const u of c.units) {
    if (!u.mgr) continue;
    const r = personWeek(g, c, u.mgr, u);
    if (r && care) leaving(g, c, u.mgr, u, r);
    else if (r === 'quit') u.mgr = null;
  }
  for (const k in c.hq.exec) {
    const p = c.hq.exec[k as 'coo'];
    const r = p ? personWeek(g, c, p, null) : null;
    if (r && p && care) leaving(g, c, p, null, r);
  }
  if (c.ceo) {
    const r = personWeek(g, c, c.ceo, null);
    if (r && care) leaving(g, c, c.ceo, null, r);
  }
}

function officeWeek(g: Game, c: Company) {
  const run = hqRun(g, c);
  if (run) book.expense(c, 'hq', run);
  let camp = 0;
  let fame = 0;
  for (const k of CAMPAIGNS) {
    const l = c.hq.camp[k.id] ?? 0;
    if (!l) continue;
    camp += campCost(g, c, k.id, l);
    fame += k.brand[l - 1];
  }
  if (camp) book.expense(c, 'promo', camp);
  if (c.hq.book > 0) {
    const w = c.hq.book / 520;
    c.hq.book -= w;
    book.wear(c, w);
  }
  if (!c.ai) {
    const open = c.units.filter((u) => u.build <= 0);
    const q = open.length ? open.reduce((t, u) => t + u.r4.reduce((a, b) => a + b, 0) / 4, 0) / open.length : 2.5;
    const reach = 1 - Math.exp(-open.reduce((t, u) => t + (u.kind === 'airline' ? Object.keys(u.cfg.routes).length * 0.9 : SIGNS[u.kind]), 0) / 13);
    const aim = clamp(0.03 + reach * clamp((q - 2.1) / 2.4, 0, 1) * 0.62 + 0.5 * (1 - Math.exp(-fame * (floor(c, 'marketing') >= 2 ? 1.3 : 1) / 0.5)) * (0.45 + 0.55 * reach) + (c.rep - 0.5) * 0.1 + (yours(g, c.id) && g.projects.includes('stadium') ? 0.1 : 0), 0, 0.97);
    c.brand += (aim - c.brand) * (g.you.perks.includes('brand') ? 0.055 : 0.034);
  }
  c.rep += (0.5 - c.rep) * 0.01;
  const l = c.hq.lab;
  if (l && --l.left <= 0) {
    c.hq.done.push(l.id);
    c.hq.lab = null;
    if (yours(g, c.id)) {
      const d = LAB[l.id];
      logCo(g, c, `Finished: ${d.name}`);
      mail(g, { from: 'Product lab', role: c.name, face: 35, title: `${d.name} is ready`, body: `${d.note}. The team is a little proud and very tired.`, tone: 'good', go: `lab:${c.id}` });
      gainXp(g, 40);
    }
  }
}

function moneyWeek(g: Game, c: Company) {
  loansWeek(g, c);
  const cash = c.books.cash;
  if (cash < 0) book.expense(c, 'interest', (-cash * (g.eco.rate + 0.09)) / 52);
  else if (floor(c, 'finance') >= 2 || groupPerk(g, c, 'savings')) book.income(c, 'extra', (cash * Math.max(0, g.eco.rate - 0.012)) / 52);
  if (c.salary && yours(g, c.id)) {
    book.expense(c, 'wages', c.salary);
    const x = c.salary * 0.75;
    g.you.cash += x;
    g.you.income.pay += x;
  }
  if (c.ext) {
    const m = MARGIN[c.sector] ?? 0.1;
    const w = c.ext.e / 52;
    book.income(c, 'rev', w / m);
    book.expense(c, 'other', w / m - w);
    return;
  }
  // tax on the profit of the week; losses are carried forward
  if (c.ai) book.expense(c, 'hq', Math.max(0, c.wk.rev) * 0.035);
  const p = opOf(c.wk) + c.wk.gain;
  let t = p * TAX * (floor(c, 'finance') >= 2 ? 0.94 : 1) * (!c.ai && g.you.perks.includes('tax') ? 0.9 : 1);
  const k = `loss_${c.id}`;
  if (t > 0) {
    const use = Math.min(t, g.flags[k] ?? 0);
    g.flags[k] = (g.flags[k] ?? 0) - use;
    t -= use;
  } else {
    const back = Math.min(c.books.tax, -t);
    g.flags[k] = (g.flags[k] ?? 0) + (-t - back);
    t = -back;
  }
  if (t) book.taxDue(c, t);
}

function quarter(g: Game, c: Company) {
  if (c.books.tax > 0) book.taxPay(c, c.books.tax);
  if (c.ext) {
    const x = c.ext;
    const pay = Math.min(Math.max(0, c.books.cash), (x.e / 4) * c.payout);
    if (pay > 0) payDividend(g, c, pay);
    // money that stays inside grows the business
    const idle = c.books.cash - x.e * 0.35;
    if (idle > 0) {
      book.buy(c, 'fixed', idle * 0.6);
      x.e += idle * 0.6 * 0.05 * pace(c);
    }
    return;
  }
  const f = { ...c.qtd };
  addFlow(f, c.wk);
  const n = netOf(f);
  if (c.payout > 0 && n > 0) {
    const x = Math.min(n * c.payout, spare(c));
    if (x > 100) payDividend(g, c, x);
  } else if (c.ai && c.books.cash > 5e6 + avg(c.wkRev, 8) * 10) payDividend(g, c, c.books.cash * 0.2);
}

/** Sell everything, pay everybody, share the rest. */
export function liquidate(g: Game, c: Company): number {
  for (const id of Object.keys(c.cost)) {
    const t = g.cos[id];
    if (!t || t.dead) continue;
    if (t.listed !== null) trade(g, c.id, id, -(t.holders[c.id] ?? 0));
    if ((t.holders[c.id] ?? 0) > 0.5) sellPrivate(g, c.id, t, 1);
  }
  for (const u of [...c.units]) closeUnit(g, c, u);
  if (c.hq.book > 0) {
    book.sell(c, 'fixed', c.hq.book, c.hq.book * 0.3);
    c.hq.book = 0;
  }
  c.hq.site = null;
  const owed = Math.min(Math.max(0, c.books.cash), c.books.loans + c.books.tax);
  const tax = Math.min(owed, c.books.tax);
  if (tax) book.taxPay(c, tax);
  if (owed - tax > 0) book.repay(c, owed - tax);
  c.loans = [];
  const rest = Math.max(0, c.books.cash);
  if (rest > 1) payDividend(g, c, rest);
  c.dead = true;
  return rest;
}
function trouble(g: Game, c: Company) {
  if (c.ext) return;
  if (c.books.cash >= 0) {
    c.dry = 0;
    return;
  }
  c.dry++;
  const gap = -c.books.cash;
  if (yours(g, c.id)) {
    const boss = c.holders[YOU] ? '' : ' (one of your daughters)';
    if (c.dry === 1 || c.dry === 5) {
      mail(g, {
        from: 'Hudson Commercial Bank', role: 'Account manager', face: 29, tone: 'bad', ev: 'empty', due: g.week + 3, title: c.dry === 1 ? `${c.name} is ${money(gap)} below zero` : `Last call for ${c.name}`,
        body: c.dry === 1 ? `This happens to good companies too${boss}. Nothing bad follows for the next eight weeks. You can sell something, borrow, or put money in.` : `Four more weeks, then we have to step in. Please choose something, anything.`,
        d: { c: c.id }, go: `money:${c.id}`,
        opts: [{ label: 'Take an emergency loan', hint: 'Fast and expensive' }, { label: 'Put in my own money', hint: `You have ${money(g.you.cash)}` }, { label: 'I will sort it out', hint: 'Sell a location, cut costs, raise prices' }],
      });
    }
    if (c.dry >= 9) {
      if ((g.flags[`em_${c.id}`] ?? -999) < g.week - 78 && (creditLeft(g, c) > 0 || fair(g, c) > gap * 0.7)) {
        g.flags[`em_${c.id}`] = g.week;
        const x = emergency(g, c);
        mail(g, { from: 'Hudson Commercial Bank', role: 'Account manager', face: 29, tone: 'bad', title: `We stepped in at ${c.name}`, body: `You now have an emergency loan of ${money(x)}. This works once. Close what loses money.`, go: `money:${c.id}` });
      } else {
        const got = liquidate(g, c);
        news(g, 'top', `${c.name} closes its doors`, 'The lawyers counted the chairs on Tuesday.', { co: c.id, big: true });
        mail(g, { from: 'City court', role: 'Administration', face: 70, tone: 'bad', title: `${c.name} is no more`, body: got > 0 ? `Everything was sold and every bill was paid. ${money(got)} was left for the owners.` : 'Everything was sold. Nothing was left over. It happens to the best, and they start again.' });
        if (!mine(g).length && g.you.cash < 60e3) {
          g.you.cash += 70e3;
          g.you.debt += 70e3;
          mail(g, { from: 'Ruth', role: 'Ran a diner for forty years', face: 4, tone: 'good', title: 'Get up, wash your face', body: 'I went broke twice before the diner worked. Here is $70,000. Pay me back when it runs, not before. And watch the rent this time.' });
        }
      }
    }
    return;
  }
  if (c.dry > 8) {
    const boss = Object.keys(c.holders).find((h) => g.people[h]) ?? Object.keys(c.holders).find((h) => g.cos[h]);
    const x = gap * 1.5 + 150e3;
    if (boss && g.people[boss] && g.people[boss].other > x * 2) {
      g.people[boss].other -= x;
      const n = x / Math.max(0.01, fair(g, c) / c.shares);
      book.issue(c, x);
      c.shares += n;
      c.holders[boss] = (c.holders[boss] ?? 0) + n;
      c.dry = 0;
      g.people[boss].soft = clamp(g.people[boss].soft + 0.15, 0, 1);
      news(g, 'business', `${g.people[boss].name} pays the bills of ${c.name}`, 'Friends say it cannot go on like this. A buyer would find an open door.', { co: c.id });
    } else if (c.dry > 26) {
      liquidate(g, c);
      news(g, 'top', `${c.name} is bankrupt`, 'Its addresses are free again. Rivals were seen measuring the windows.', { co: c.id, big: true });
    } else if (c.dry === 9) {
      const worst = [...c.units].sort((a, b) => avg(a.hist.map((h) => h.p), 8) - avg(b.hist.map((h) => h.p), 8))[0];
      if (worst && c.units.length > 1) closeUnit(g, c, worst);
      c.dry = 4;
    }
  }
}

/** Somebody new opens when a business has too few independent companies left. */
function newcomers(g: Game) {
  if (g.week < 40 || g.week % 13 !== 6) return;
  for (const k of KINDS) {
    const n = live(g).filter((c) => c.sector === k && c.ai).length;
    if (n >= (k === 'coffee' ? 4 : 3) || !chance(g, 0.5)) continue;
    const used = new Set(Object.values(g.cos).map((c) => c.name));
    const def = NEWCOMERS[k].filter((x) => !used.has(x.name))[0];
    if (!def) continue;
    const id = `n${g.uid++}`;
    const who = `p_${id}`;
    const name = fullName(g);
    g.people[who] = { id: who, name, face: ri(g, 0, 1e6), other: rr(g, 3e6, 16e6), soft: rr(g, 0.4, 0.75), view: 0, line: `Started ${def.name} with a borrowed table.` };
    const start = { coffee: 2.4e6, hotel: 9e6, taxi: 3e6, airline: 6e6 }[k] * rr(g, 0.8, 1.4) * 1.03 ** (g.week / 52);
    const c = addCompany(g, newCompany({ id, name: def.name, sector: k, color: def.color, glyph: def.glyph, tick: def.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() }, g.week, 1e6, { [who]: 1e6 }));
    book.issue(c, start);
    c.ai = { skill: rr(g, 5, 7.5), style: pick(g, ['premium', 'cheap', 'classic'] as const), appetite: rr(g, 0.6, 0.9), boss: who, tagline: def.tag };
    c.brand = 0.15;
    c.price = start / c.shares;
    news(g, 'business', `${def.name} enters the city`, `${name} has ${money(start)} and a plan: “${def.tag}.”`, { co: id });
  }
}

function ownerWeek(g: Game) {
  const y = g.you;
  const cost = livingCost(g);
  if (y.cash >= cost) y.cash -= cost;
  else {
    // no ruin by rent: you live on noodles, unpaid interest is added to the debt
    if (y.debt > 0) y.debt += Math.max(0, cost - y.cash) * 0.5;
    y.cash = Math.max(0, y.cash - cost);
  }
  y.time = 3 + (y.perks.includes('time') ? 1 : 0);
}

export function nextWeek(g: Game): WeekReport {
  const was = worth(g);
  const before = new Map(mine(g).flatMap((c) => c.units).map((u) => [u.id, { p: u.hist[u.hist.length - 1]?.p ?? 0, e: u.last }]));
  const sky = g.weather;
  const caps = new Map(live(g).filter((c) => c.listed !== null).map((c) => [c.id, c.price * c.shares]));
  const letters = new Set(g.inbox.map((m) => m.id));
  g.you.income = { pay: 0, div: 0, other: 0 };
  g.week++;
  g.weather = g.nextWeather;
  g.nextWeather = weatherFor(g, g.week + 1);
  const phase = ecoWeek(g);
  const on = cityWeek(g);
  if (on) news(g, 'city', on.head, on.body);
  if (phase) news(g, 'top', { growth: 'The city grows again', boom: 'Boom: everybody is hiring', slowdown: 'Shoppers get careful', recession: 'Recession', recovery: 'The worst is over' }[phase], { growth: 'Offices fill up and so do the cafés below them.', boom: 'Rents, wages and self-confidence rise at the same time.', slowdown: 'People still buy coffee. They now read the price first.', recession: 'Offices send people home, hotels send flowers to empty rooms. Those with cash go shopping for companies.', recovery: 'Money is cheap, landlords are friendly and visitors are back.' }[phase], { big: phase === 'recession' || phase === 'boom' });

  const vacant = comeFree(g);
  overdue(g);
  unitsWeek(g);
  for (const c of live(g)) {
    if (!c.ext) {
      peopleWeek(g, c);
      officeWeek(g, c);
    }
    moneyWeek(g, c);
  }
  if (g.week % 13 === 0) for (const c of live(g)) quarter(g, c);
  for (const c of live(g)) {
    if (c.ai) rivalWeek(g, c, (t, b, sec) => news(g, sec, t, b, { co: c.id }));
    else if (yours(g, c.id) && !c.ext) staffWork(g, c);
  }
  newcomers(g);

  // close the books of the week
  for (const c of live(g)) {
    push(c.wkRev, c.wk.rev + c.wk.extra, 104);
    push(c.wkOp, opOf(c.wk), 104);
    push(c.wkNet, netOf(c.wk), 104);
    addFlow(c.qtd, c.wk);
    c.prev = c.wk;
    c.wk = flow0();
    if (g.week % 13 === 0) {
      c.quarters.push({ q: g.week / 13, f: c.qtd, b: { ...c.books } });
      if (c.quarters.length > (yours(g, c.id) ? 44 : 9)) c.quarters.shift();
      c.qtd = flow0();
    }
  }
  for (const c of live(g)) trouble(g, c);
  marketWeek(g);
  fundWeek(g, caps);
  ownerWeek(g);
  refreshPools(g);
  eventWeek(g);

  // you
  if (g.you.income.div > 0) g.flags.divs = (g.flags.divs ?? 0) + 1;
  g.flags.bestDiv = Math.max(g.flags.bestDiv ?? 0, g.you.income.div);
  if (g.flags.xp) {
    gainXp(g, g.flags.xp);
    delete g.flags.xp;
  }
  const own = mine(g);
  const net = own.reduce((t, c) => t + (c.wkOp[c.wkOp.length - 1] ?? 0), 0);
  if (net > g.stats.bestWeek) g.stats.bestWeek = net;
  if (net > 0) gainXp(g, 2 + Math.max(0, Math.log10(net) - 2));
  const lvl = g.you.level;
  g.since.earned += net;
  const goals = reached(g);
  pickAim(g);
  patience(g);
  const now = worth(g);
  push(g.you.worth, now, 160);
  if (g.week % 4 === 0) push(g.you.worthL, now, 520);
  const rank = richList(g).findIndex((r) => r.you) + 1;
  g.you.rank = rank;
  g.you.bestRank = g.you.bestRank ? Math.min(g.you.bestRank, rank) : rank;
  g.you.incomePrev = { ...g.you.income };
  yearWeek(g);

  headlines(g, own, was, now);
  const isPaper = paper(g);

  const notes: WeekReport['notes'] = [];
  const fresh = g.inbox.filter((m) => !letters.has(m.id));
  for (const m of fresh) if (!m.by) notes.push({ t: m.title, tone: m.tone ?? 'info', go: `mail:${m.id}` });
  const season = SEASONS[g.week % 52];
  const touched = season && own.flatMap((c) => c.units).find((u) => season[0].includes(u.kind) && u.build <= 0);
  if (touched) notes.push({ t: season[1], tone: 'info', go: `unit:${touched.id}:offer` });
  for (const c of own) {
    for (const u of c.units) {
      if (u.build <= 0 && u.opened === g.week) notes.push({ t: `${SITE[u.site].name} is open`, tone: 'good', go: `unit:${u.id}` });
      if (!u.mgr && !c.ceo && u.red === 4) notes.push({ t: `${SITE[u.site].name} has lost money for four weeks`, tone: 'bad', go: `unit:${u.id}` });
      if (!u.mgr && !c.ceo && u.cond < 0.5 && u.cond > 0.49) notes.push({ t: `${SITE[u.site].name} looks worn. Renovating costs ${money(renovateCost(u))}`, tone: 'bad', go: `unit:${u.id}` });
    }
  }
  for (const id of vacant) {
    const s = SITE[id];
    if (strong(id) && own.some((c) => c.sector === SPOT[s.kind] && c.units.length)) notes.push({ t: `${s.name} is ${s.kind === 'lot' ? 'for sale' : 'for lease'}: ${people(Math.round(crowd(id) / 100) * 100)} ${s.kind === 'shop' ? 'people' : s.kind === 'lot' ? 'travellers' : 'rides'} a week`, tone: 'info', go: `site:${id}` });
  }
  for (const m of fresh) if (m.by) notes.push({ t: `${m.by} took care of a letter: ${m.title}`, tone: 'info', go: `mail:${m.id}` });
  if (g.you.level > lvl) notes.push({ t: `Level ${g.you.level}: ${titleOf(g.you.level)}`, tone: 'good', go: 'career' });
  const rep: WeekReport = {
    w: g.week,
    co: own.filter((c) => c.units.length || c.ext || c.sector === 'holding').map((c) => {
      const n = c.wkNet.length;
      return { id: c.id, rev: c.wkRev[n - 1] ?? 0, net: c.wkNet[n - 1] ?? 0, revWas: c.wkRev[n - 2] ?? 0, netWas: c.wkNet[n - 2] ?? 0, cash: c.books.cash };
    }),
    units: own.flatMap((c) => c.units.filter((u) => u.build <= 0 && u.last).map((u) => ({ co: c.id, unit: u.id, site: u.site, profit: u.last?.profit ?? 0, was: before.get(u.id)?.p ?? 0, rev: u.last?.rev ?? 0, why: u.last ? because(g, u, before.get(u.id)?.e, u.last, sky) || undefined : undefined }))),
    you: { pay: g.you.income.pay, div: g.you.income.div, worth: now, was },
    notes, goals, paper: isPaper, sky: skyLine(new Set(own.flatMap((c) => c.units.filter((u) => u.build <= 0).map((u) => u.kind))), sky, g.weather) || undefined,
  };
  g.report = rep;
  return rep;
}
/** Used by tests and by the bots: is every book in balance? */
export { GOAL, invest, PHASE_NAMES, pct, checkControl, stake, MARKET, mortgageLeft };
