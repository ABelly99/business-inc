/** Bots play whole careers, so that prices and costs can be judged with numbers instead of feelings. `npm run balance [years] [seeds]` */
import { AREAS, SITE, SITES } from '../src/city/grid';
import { autoUnit } from '../src/sim/auto';
import { borrow, creditLeft, LOANS } from '../src/sim/bank';
import { assets, avg } from '../src/sim/core';
import { draft, freeSites, growFleet, scout } from '../src/sim/delegate';
import { settled } from '../src/sim/eval';
import { answer } from '../src/sim/events';
import { boardCap } from '../src/sim/letters';
import { newGame } from '../src/sim/game';
import { choosePerk, GOALS } from '../src/sim/goals';
import { act, billFor, buyFloor, buyHome, found, fund, hireExec, hireManager, moveHq, openLocation, setSalary, slotsOf, special, spareOf } from '../src/sim/actions';
import { affordable, cap, fair, ipo, ipoBlock, tender, tenderVotes, trade } from '../src/sim/market';
import { live, mine, YOU, yours } from '../src/sim/own';
import { overall } from '../src/sim/people';
import { inject } from '../src/sim/market';
import { money } from '../src/sim/say';
import { homePrice, worth } from '../src/sim/wealth';
import { nextWeek } from '../src/sim/week';
import { pledge, vowText } from '../src/sim/year';
import type { Company, Game, Industry, UnitOf } from '../src/sim/types';

declare const process: { argv: string[] };

const YEARS = Number(process.argv[2] ?? 8);
const SEEDS = Number(process.argv[3] ?? 3);
const START = process.argv[4] ?? 'barista';
const SKILL = Number(process.argv[5] ?? 6);
const say = process.argv.includes('-v');

function openBest(g: Game, c: Company, kind: Industry, money0: number, patience: number): boolean {
  if (kind === 'airline') {
    if (c.units.length) return false;
    const u = draft(g, c, 'jfk', 'airline', 'classic') as UnitOf<'airline'>;
    if (billFor(g, c, u).total > money0) return false;
    if (settled(g, c, u, 6).profit < 3000) return false;
    return !openLocation(g, c, u);
  }
  const idea = scout(g, { ...c, ai: null } as Company, kind, money0, SKILL, 12);
  if (!idea || idea.back > patience) return false;
  return !openLocation(g, c, idea.unit);
}
function play(seed: number) {
  const g = newGame({ name: 'Bot', face: 1, start: START, seed });
  const marks: string[] = [];
  const mark = (t: string) => {
    if (!marks.some((m) => m.endsWith(` ${t}`))) marks.push(`${(g.week / 52).toFixed(1)}y ${t}`);
  };
  const first = found(g, YOU, { name: 'Bot Coffee', color: 0x336699, glyph: 'coffee' }, 'coffee', g.you.cash * 0.92);
  if (typeof first === 'string') throw new Error(first);
  openBest(g, first, 'coffee', first.books.cash * 0.8, 400);
  const rows: string[] = [];
  const reached = new Map<string, number>();
  for (let w = 0; w < YEARS * 52; w++) {
    nextWeek(g);
    // a promise every year, sometimes for size, sometimes for quality, sometimes for something new
    if (g.vows) pledge(g, g.vows[(g.years.length + seed) % g.vows.length].k);
    for (const c of live(g)) {
      const b = c.books;
      const gap = assets(b) - b.loans - b.tax - b.paid - b.kept;
      if (Math.abs(gap) > 1 + Math.abs(assets(b)) * 1e-6) throw new Error(`books of ${c.name} are off by ${gap} in week ${g.week}`);
      if (!Number.isFinite(c.price) || !Number.isFinite(b.cash)) throw new Error(`broken numbers at ${c.name}`);
    }
    for (const m of g.inbox) if (m.opts && !m.done) answer(g, m.id, m.ev === 'leaving' || m.ev === 'empty' ? 0 : g.week % m.opts.length);
    while (g.you.offer?.length) choosePerk(g, g.you.offer[g.week % g.you.offer.length]);
    const own = mine(g).filter((c) => !c.ext);
    for (const c of own) {
      const open = c.units.filter((u) => u.build <= 0);
      for (const u of open) {
        if (!u.mgr && !c.ceo && (g.week + u.id.length) % 3 === 0) autoUnit(g, c, u, { people: SKILL, product: SKILL, promo: SKILL, numbers: SKILL }, 'balanced', {});
        if (!u.mgr && u.hist.length > 8 && open.length > 2) {
          const p = [...g.pool].sort((a, b) => overall(b.sk) - overall(a.sk))[0];
          if (p && avg(u.hist.map((h) => h.p), 4) > p.pay * 1.5) hireManager(g, c, u, p.id);
        }
      }
      const weak = [...open].sort((a, b) => a.cond - b.cond)[0];
      if (weak && g.you.time > 0) act(g, weak, weak.cond < 0.8 ? 'tidy' : 'talk');
      if (weak && g.you.time > 0) act(g, weak, 'shift');
      const cash = spareOf(c);
      // credit for growth
      if (open.length && c.books.loans < 0.7 * avg(c.wkOp, 8) * 60 && g.week % 6 === 0) {
        const k = LOANS[c.sector === 'hotel' ? 2 : 1];
        const x = creditLeft(g, c, k) * 0.7;
        if (x > 20e3) borrow(g, c, k, x);
      }
      if (c.sector === 'airline') {
        const u = c.units[0] as UnitOf<'airline'> | undefined;
        if (u && u.build <= 0 && g.week % 9 === 0 && avg(c.wkOp, 6) > 10e3) growFleet(g, c, u, cash * 0.7, SKILL);
      } else if (c.units.filter((u) => u.build > 0).length < 1 + open.length / 5 && !c.ceo) openBest(g, c, c.sector as Industry, cash, c.sector === 'hotel' ? 220 : 60 + Math.min(70, cash / 15e3));
      if (!c.hq.site && open.length >= 5 && cash > 200e3) {
        const o = SITES.filter((s) => s.kind === 'office').sort((a, b) => a.size - b.size).find((s) => !moveHq(g, c, s.id));
        if (o) mark(`HQ ${c.name}`);
      }
      if (c.hq.site && g.week % 5 === 0) {
        if (Object.values(c.hq.floors).reduce((a, b) => a + b, 0) >= slotsOf(c.hq.site) && cash > 300e3) {
          const now = SITE[c.hq.site].size;
          SITES.filter((s) => s.kind === 'office' && s.size > now * 1.3).sort((a, b) => a.size - b.size).find((s) => !moveHq(g, c, s.id));
        }
        for (const f of ['finance', 'exec', 'people', 'ops', 'marketing', 'lab', 'deals']) {
          if ((c.hq.floors[f] ?? 0) < (open.length > 8 ? 2 : 1) && cash > 250e3 && !buyFloor(c, f)) break;
        }
        for (const p of g.heads) if (p.role !== 'ceo' && avg(c.wkOp, 8) > p.pay * 6 && !hireExec(g, c, p.id)) mark(`executive at ${c.name}`);
      }
      if (c.hq.exec.cdo) c.budget = cash * 0.6;
      if (g.week % 13 === 0) setSalary(c, avg(c.wkOp, 8) > 4000 ? boardCap(c) : 0);
      if (!ipoBlock(g, c).length) {
        const r = ipo(g, c, { fresh: 0.15, old: 0.05, ask: 1 });
        if (r.ok) mark(`IPO ${c.name} at ${money(cap(g, c))}`);
      }
    }
    // a second, third and fourth business
    const next = (['taxi', 'hotel', 'airline'] as Industry[]).find((k) => !own.some((c) => c.sector === k));
    const top = own.sort((a, b) => b.books.cash - a.books.cash)[0];
    const need = { coffee: 0, taxi: 0.9e6, hotel: 2.2e6, airline: 2.6e6 };
    if (next && top && spareOf(top) + g.you.cash > need[next] && top.units.length >= 4) {
      if (spareOf(top) > g.you.cash) special(g, top, spareOf(top) * 0.95);
      const c = found(g, YOU, { name: `Bot ${next}`, color: 0x226644, glyph: 'bird' }, next, g.you.cash * 0.9);
      if (typeof c !== 'string') {
        if (openBest(g, c, next, c.books.cash * 0.85, 200)) mark(`starts ${next}`);
      }
    }
    for (const c of own) {
      if (c.books.cash < 0 && g.you.cash > 5000) inject(g, YOU, c, Math.min(g.you.cash, -c.books.cash + 5000));
      if (g.week % 13 === 1 && spareOf(c) > avg(c.wkRev, 8) * 9 && c.units.length > 3) special(g, c, spareOf(c) * 0.4);
    }
    // the owner: homes, shares, takeovers
    if (g.you.cash > 3e6) {
      const t = live(g).filter((c) => !yours(g, c.id) && !own.some((o) => o.id === c.id)).map((c) => ({ c, v: tenderVotes(g, YOU, c, 0.42) })).filter(({ c, v }) => v.reduce((s, x) => s + x.n * x.yes, 0) / c.shares > 0.56 && cap(g, c) * 1.45 < g.you.cash).sort((a, b) => cap(g, b.c) - cap(g, a.c))[0];
      if (t && g.week % 8 === 0) {
        const r = tender(g, YOU, t.c.id, 0.42);
        if (r.ok) mark(`buys ${t.c.name} (${money(r.cost)})`);
      }
    }
    if (g.you.cash > 700e3 && !g.you.homes.includes('home1') && homePrice(g, 'home1') < g.you.cash * 0.6) buyHome(g, 'home1');
    if (g.week % 26 === 0 && g.you.cash > 400e3) fund(g, g.you.cash * 0.2);
    if (g.week === 60 && g.you.cash > 10e3) {
      const q = live(g).find((c) => c.id === 'fizzwell');
      if (q) trade(g, YOU, q.id, affordable(g, YOU, q) * 0.2);
    }
    if (g.week % 26 === 0) {
      const u = own.flatMap((c) => c.units);
      const by = (k: string) => u.filter((x) => x.kind === k).length;
      rows.push(`  y${(g.week / 52).toFixed(1).padStart(4)}  worth ${money(worth(g)).padStart(8)}  cash ${money(g.you.cash).padStart(8)}  weekly profit ${money(own.reduce((t, c) => t + avg(c.wkOp, 8), 0)).padStart(8)}  cafés ${by('coffee')}  depots ${by('taxi')}  hotels ${by('hotel')}  aircraft ${u.reduce((t, x) => t + (x.kind === 'airline' ? x.cfg.planes.length : 0), 0)}  firms ${mine(g).length}  lvl ${g.you.level}  goals ${g.goals.length}  ${g.eco.phase}`);
    }
    for (const v of [1e6, 1e7, 1e8, 1e9, 1e10]) if (worth(g) >= v) mark(`worth ${money(v)}`);
    for (const id of g.goals) if (!reached.has(id)) reached.set(id, g.week);
  }
  console.log(`seed ${seed}, start ${START}, bot skill ${SKILL}`);
  if (say) console.log(rows.join('\n'));
  else console.log(rows.filter((_, i) => i % 2 === 1).join('\n'));
  console.log(`  ${marks.join(' | ')}`);
  console.log(`  goals per year: ${Array.from({ length: YEARS }, (_, y) => [...reached.values()].filter((w) => Math.floor((w - 1) / 52) === y).length).join(' ')}`);
  const vows = g.years.flatMap((y) => y.vow ?? []);
  console.log(`  promises: ${vows.filter((v) => v.kept).length} of ${vows.length} kept: ${vows.map((v) => `${vowText(v)} ${v.kept ? 'yes' : 'no'}`).join(', ')}`);
  console.log(`  never reached: ${GOALS.filter((q) => !g.goals.includes(q.id)).map((q) => `${q.id} ${Math.round(q.at(g) * 100)}`).join(', ')}`);
  console.log(`  free: shops ${freeSites(g, 'coffee').length}/${SITES.filter((s) => s.kind === 'shop').length}, lots ${freeSites(g, 'hotel').length}, garages ${freeSites(g, 'taxi').length}`);
  if (say) {
    for (const c of mine(g)) console.log('   ', c.name, c.sector, 'value', money(fair(g, c)), 'cash', money(c.books.cash), 'op', money(avg(c.wkOp, 8)), 'brand', c.brand.toFixed(2), 'debt', money(c.books.loans));
    for (const u of own0(g)) console.log('     ', u);
  }
}
const own0 = (g: Game) => mine(g).flatMap((c) => c.units).slice(0, 14).map((u) => `${SITE[u.site].name} (${AREAS[SITE[u.site].area].name}) ${u.kind} profit ${money(avg(u.hist.map((h) => h.p), 8))} spent ${money(u.spent)} ratings ${u.r4.map((x) => x.toFixed(1)).join('/')} known ${u.aw.toFixed(2)} mgr ${u.mgr ? overall(u.mgr.sk).toFixed(1) : '-'}`);
const ONE = process.argv.find((a) => a.startsWith('seed='));
if (ONE) play(Number(ONE.slice(5)));
else for (let s = 1; s <= SEEDS; s++) play(s * 101);
