/**
 * A grown-up career for looking at every screen: four businesses, a head office, shares and letters.
 * The check tools load it into the running game, so nothing here ends up in the published site.
 */
import { SITES } from '../src/city/grid';
import { buyFloor, buyItem, found, hireExec, hireManager, moveHq, openLocation, rentFor, setCampaign } from '../src/sim/actions';
import { borrow, LOANS } from '../src/sim/bank';
import { draft, freeSites, startLab, takenSites } from '../src/sim/delegate';
import { newGame } from '../src/sim/game';
import { trade } from '../src/sim/market';
import { live, YOU, yours } from '../src/sim/own';
import { makePerson } from '../src/sim/people';
import type { Company, Game, Industry } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';
import { closeYear } from '../src/sim/year';

const must = <T>(x: T | string | null): T => {
  if (typeof x === 'string') throw new Error(x);
  return x as T;
};
function places(g: Game, c: Company, kind: Industry, how: Parameters<typeof draft>[4], n = 1, skip = 0) {
  for (const s of freeSites(g, kind).slice(skip, skip + n)) {
    const u = draft(g, c, s.id, kind, how);
    u.rent = rentFor(g, s.id);
    must(openLocation(g, c, u));
  }
}
export function sample(seed = 77): Game {
  const g = newGame({ name: 'Robin', face: 311, start: 'heir', seed });
  g.you.cash += 95e6;
  const start = (name: string, color: number, glyph: Company['glyph'], kind: Industry, cash: number) => must<Company>(found(g, YOU, { name, color, glyph }, kind, cash));
  const a = start('Lamplight Coffee', 0xb5432f, 'coffee', 'coffee', 9e6);
  places(g, a, 'coffee', 'classic', 6);
  const b = start('Marlow Hotels', 0x2f6f63, 'bed', 'hotel', 32e6);
  places(g, b, 'hotel', 'premium');
  const c = start('Yellowbird Cabs', 0xf2c033, 'taxi', 'taxi', 4e6);
  places(g, c, 'taxi', 'classic');
  const d = start('Cloudline', 0x1f4f86, 'bird', 'airline', 22e6);
  places(g, d, 'airline', 'classic');
  const office = SITES.filter((s) => s.kind === 'office' && !takenSites(g).has(s.id)).sort((x, y) => y.size - x.size)[2];
  must(moveHq(g, a, office.id));
  for (const f of ['exec', 'finance', 'marketing', 'lab', 'people', 'exec', 'lab'] as const) must(buyFloor(a, f));
  for (const r of ['coo', 'cmo', 'cdo'] as const) {
    const p = makePerson(g, r, 6);
    g.heads.push(p);
    must(hireExec(g, a, p.id));
  }
  startLab(g, a, 'app');
  must(setCampaign(a, 'subway', 2));
  must(borrow(g, a, LOANS[1], 60e3));
  must(buyItem(g, 'plant'));
  const shares = live(g).filter((x) => x.listed !== null && !yours(g, x.id)).sort((x, y) => x.price * x.shares - y.price * y.shares);
  for (const x of shares.slice(0, 3)) trade(g, YOU, x.id, Math.floor(4e5 / x.price));
  for (let i = 0; i < 30; i++) {
    nextWeek(g);
    // somebody looks after the first café, the others stay with the owner
    if (i === 12 && g.pool.length) must(hireManager(g, a, a.units[0], g.pool[0].id));
  }
  // the family gets a head that owns the others one day
  must(found(g, YOU, { name: 'Quill & Harbor', color: 0x4a3a63, glyph: 'crown' }, 'holding', 6e4));
  // a building site and a fresh report
  places(g, a, 'coffee', 'premium');
  nextWeek(g);
  // and a year that is over, with a promise that was kept
  g.vow = { k: 'open', from: 0, goal: 9, xp: 400, kept: g.week };
  closeYear(g);
  g.tut = 0;
  return g;
}

export interface Stop {
  name: string;
  /** a moment is the review of the year, `x` says how many pages to turn */
  kind: 'room' | 'sheet' | 'moment';
  k: string;
  id?: string;
  /** the tab of a room, the second argument of a sheet */
  x?: string;
}
/** Every room, every tab and every sheet, with something to show in it. */
export function stops(g: Game): Stop[] {
  const own = (s: Industry) => live(g).find((c) => c.sector === s && yours(g, c.id) && c.units.length)!;
  const [a, b, c, d] = (['coffee', 'hotel', 'taxi', 'airline'] as const).map(own);
  const top = live(g).find((x) => x.sector === 'holding' && !x.ext && yours(g, x.id))!;
  const listed = live(g).filter((x) => x.listed !== null && !yours(g, x.id));
  const held = listed.find((x) => x.holders[YOU] > 0) ?? listed[0];
  const rival = live(g).find((x) => x.ai && x.units.length)!;
  const boss = Object.values(rival.holders).length ? Object.keys(rival.holders).find((h) => h.startsWith('p_')) : undefined;
  const free = (k: Industry) => freeSites(g, k)[0].id;
  const list: Stop[] = [];
  const room = (k: string, id?: string, x?: string) => list.push({ name: [k, x ?? ''].filter(Boolean).join('-'), kind: 'room', k, id, x });
  const sheet = (k: string, id?: string, x?: string) => list.push({ name: `sheet-${k}${x ? `-${x}` : ''}`, kind: 'sheet', k, id, x });
  for (const u of [a, b, c, d].map((q) => q.units[0])) for (const t of ['home', 'offer', 'team', 'promo', 'money']) {
    room('place', u.id, t);
    list[list.length - 1].name = `${u.kind}-${t}`;
  }
  for (const k of ['coffee', 'hotel', 'taxi'] as const) {
    room('open', free(k));
    list[list.length - 1].name = `open-${k}`;
  }
  for (const t of ['office', 'team', 'lab', 'brand', 'money']) room('hq', a.id, t);
  for (const t of ['loans', 'private']) room('bank', a.id, t);
  for (const t of ['market', 'mine', 'fund']) room('market', undefined, t);
  for (const t of ['buy', 'list', 'merge']) room('deals', undefined, t);
  for (const t of ['rich', 'firms']) room('ranks', undefined, t);
  for (const t of ['home', 'homes', 'things', 'city']) room('home', undefined, t);
  for (const [n, x] of [['own', a.id], ['holding', top.id], ['rival', rival.id], ['listed', held.id]]) {
    room('company', x);
    list[list.length - 1].name = `company-${n}`;
  }
  for (const k of ['empire', 'career', 'places', 'inbox', 'papers', 'settings', 'new']) room(k);
  const letter = g.inbox.find((m) => m.opts?.length && m.done == null) ?? g.inbox[g.inbox.length - 1];
  if (letter) room('letter', letter.id);
  for (const [i, n] of ['eve', 'best', 'sums', 'result', 'vow'].entries()) list.push({ name: `year-${n}`, kind: 'moment', k: 'year', x: String(i) });
  list.push({ name: 'kept', kind: 'moment', k: 'kept' });
  for (const k of ['week', 'vow', 'lens', 'menu', 'switch', 'economy', 'slots', 'found', 'perk']) sheet(k);
  for (const k of ['hotel', 'taxi', 'airline', 'holding']) {
    sheet('found', k);
    list[list.length - 1].name = `sheet-found-${k}`;
  }
  sheet('site', free('coffee'));
  sheet('site', rival.units[0].site);
  list[list.length - 1].name += '-rival';
  sheet('brand', a.id);
  sheet('hire', a.units[1].id);
  sheet('hire', a.id, 'cfo');
  sheet('cars', c.units[0].id, 'hybrid');
  sheet('route', d.units[0].id, 'lon');
  sheet('plane', d.units[0].id, 'jet');
  sheet('move', SITES.find((s) => s.kind === 'office' && !takenSites(g).has(s.id))!.id, a.id);
  sheet('exec', a.id, 'coo');
  sheet('loan', a.id, 'grow');
  sheet('repay', a.id, a.loans[0]?.id);
  sheet('cash', a.id, 'in');
  sheet('trade', held.id);
  sheet('bid', held.id);
  sheet('offer', rival.id, boss);
  if (boss) sheet('tycoon', boss, rival.id);
  sheet('propose', held.id);
  sheet('part', a.id);
  sheet('under', a.id);
  sheet('under', top.id, 'take');
  sheet('merge', a.id, live(g).find((x) => x.sector === 'coffee' && x.ai)?.id);
  sheet('ipo', a.id);
  sheet('item', 'piano');
  sheet('gift', 'garden');
  return list;
}
