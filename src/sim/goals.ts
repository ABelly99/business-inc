/** Goals, experience, perks. There is always a small, a middle and a large goal, each with visible progress. */
import { AREAS, SITE } from '../city/grid';
import type { Glyph } from '../data/glyphs';
import { PERK, PERKS, TITLES } from './data/life';
import { KM } from './data/offers';
import { carsOf, floor } from './eval';
import { cap } from './market';
import { live, mine, stake, YOU, yours } from './own';
import { clamp, shuffle } from './rng';
import { richList, worth } from './wealth';
import type { Company, Game, Industry } from './types';

export type Tier = 'now' | 'next' | 'dream';
export interface Goal {
  id: string;
  tier: Tier;
  name: string;
  note: string;
  xp: number;
  icon: Glyph;
  /** 0..1 */
  at: (g: Game) => number;
  /** shown only when this is true */
  when?: (g: Game) => boolean;
}
const units = (g: Game) => mine(g).flatMap((c) => c.units);
const open = (g: Game) => units(g).filter((u) => u.build <= 0);
const kinds = (g: Game) => new Set(open(g).map((u) => u.kind));
const own = (g: Game) => mine(g).filter((c) => c.units.length || c.sector === 'holding' || c.ext);
const net = (g: Game) => mine(g).reduce((t, c) => t + (c.wkOp[c.wkOp.length - 1] ?? 0), 0);
const served = (g: Game) => Object.values(g.stats.served).reduce((a, b) => a + b, 0);
const areas = (g: Game) => new Set(open(g).map((u) => SITE[u.site].area)).size;
const KINDS: Industry[] = ['coffee', 'hotel', 'taxi', 'airline'];
const taken = (g: Game) => Object.values(g.cos).filter((c) => g.flags[`took_${c.id}`]);
const sales = (c: Company, k: Industry) => c.units.reduce((t, u) => t + (u.kind === k ? (u.last?.rev ?? 0) : 0), 0);
/** How many of the four businesses are led by your companies together. */
const leads = (g: Game) => KINDS.filter((k) => {
  let me = 0;
  let best = 0;
  for (const c of live(g)) {
    const x = sales(c, k);
    if (yours(g, c.id)) me += x;
    else best = Math.max(best, x);
  }
  return me > best;
}).length;
const G = (id: string, tier: Tier, icon: Glyph, name: string, note: string, xp: number, at: Goal['at'], when?: Goal['when']): Goal => ({ id, tier, name, note, xp, icon, at, when });
const upTo = (v: number, goal: number) => clamp(v / goal, 0, 1);
/** Large numbers feel closer on a log scale. */
const logTo = (v: number, from: number, goal: number) => clamp(Math.log(Math.max(v, from) / from) / Math.log(goal / from), 0, 1);

export const GOALS: Goal[] = [
  G('found', 'now', 'signature', 'Found your company', 'Pick a name and a logo', 60, (g) => (own(g).length || mine(g).length ? 1 : 0)),
  G('open1', 'now', 'storefront', 'Open your first location', 'Choose a free address on the map', 80, (g) => (open(g).length ? 1 : units(g).length ? 0.6 : 0)),
  G('green', 'now', 'trend-up', 'Finish a week in profit', 'Any location counts', 80, (g) => (open(g).some((u) => (u.last?.profit ?? -1) > 0 && u.hist.length > 0) ? 1 : 0.3)),
  G('three', 'now', 'coins', 'Earn $3,000 in one week', 'With one location', 90, (g) => upTo(Math.max(0, ...open(g).map((u) => u.hist[u.hist.length - 1]?.p ?? 0)), 3000)),
  G('mgr', 'now', 'user', 'Hire a manager', 'So that you can look away for a minute', 90, (g) => (units(g).some((u) => u.mgr) ? 1 : 0.2)),
  G('open2', 'now', 'buildings', 'Open a second location', 'Far enough not to steal your own guests', 110, (g) => upTo(open(g).length, 2)),
  G('known', 'now', 'megaphone', 'Be known by half of a neighbourhood', 'Good places talk for themselves, advertising is faster', 90, (g) => upTo(Math.max(0, ...open(g).map((u) => u.aw)), 0.5)),
  G('stock', 'now', 'chart-line-up', 'Buy your first shares', 'The exchange is in the Financial District', 90, (g) => (g.stats.trades > 0 ? 1 : 0.1), (g) => g.week > 10),
  G('run3', 'now', 'map-pin', 'Run three locations', 'A small chain is still a chain', 110, (g) => upTo(open(g).length, 3)),
  G('wk10', 'now', 'coins', 'Earn $10,000 in a week', 'All your places together', 110, (g) => upTo(net(g), 10e3)),
  G('serve', 'now', 'users-three', 'Serve 25,000 people', 'Guests, riders and passengers together', 100, (g) => upTo(served(g), 25e3)),
  G('star4', 'now', 'star', 'Earn four stars', 'In any rating of any location', 100, (g) => upTo(Math.max(0, ...open(g).flatMap((u) => u.r4)), 4)),
  G('div', 'now', 'hand-coins', 'Receive a dividend', 'Money for owning, not for working', 90, (g) => (g.flags.divs ? 1 : 0.2), (g) => g.stats.trades > 0),
  G('save', 'now', 'piggy-bank', 'Have $100,000 of your own', 'In your private account', 100, (g) => upTo(g.you.cash, 100e3), (g) => g.week > 20),
  G('five', 'now', 'map-pin', 'Run five locations', 'Your name is on five streets', 150, (g) => upTo(open(g).length, 5)),
  G('wk30', 'now', 'coins', 'Earn $30,000 in a week', 'All your companies together', 170, (g) => upTo(net(g), 30e3), (g) => net(g) > 6e3),
  G('areas', 'now', 'compass', 'Be in eight neighbourhoods', 'Every part of the city has its own kind of guests', 200, (g) => upTo(areas(g), 8), (g) => open(g).length >= 5),
  G('camp', 'now', 'megaphone', 'Run a city campaign', 'Needs a marketing floor', 100, (g) => (mine(g).some((c) => Object.values(c.hq.camp).some((l) => l > 0)) ? 1 : mine(g).some((c) => floor(c, 'marketing')) ? 0.6 : 0.1), (g) => mine(g).some((c) => c.hq.site)),
  G('serve2', 'now', 'users-three', 'Serve a million people', 'About one in eight New Yorkers', 250, (g) => upTo(served(g), 1e6), (g) => open(g).length >= 5),
  G('happy', 'now', 'smiley', 'Have ten managers who like their job', 'Fair pay, good results and a lunch now and then', 220, (g) => upTo(units(g).filter((u) => (u.mgr?.mood ?? 0) >= 0.6).length, 10), (g) => units(g).filter((u) => u.mgr).length >= 5),
  G('ten', 'now', 'map-trifold', 'Run ten locations', 'Your pins cover the map', 220, (g) => upTo(open(g).length, 10), (g) => open(g).length >= 4),
  G('star45', 'now', 'star', 'Earn 4.5 stars', 'In any rating of any location', 160, (g) => upTo(Math.max(0, ...open(g).flatMap((u) => u.r4)), 4.5), (g) => open(g).length >= 3),
  G('wk100', 'now', 'coins', 'Earn $100,000 in a week', 'All your companies together', 260, (g) => upTo(net(g), 100e3), (g) => net(g) > 15e3),
  G('lab', 'now', 'lightbulb', 'Invent something', 'Needs a lab in the head office', 200, (g) => (mine(g).some((c) => c.hq.done.length) ? 1 : mine(g).some((c) => c.hq.lab) ? 0.7 : mine(g).some((c) => floor(c, 'lab')) ? 0.4 : 0.1), (g) => mine(g).some((c) => c.hq.site)),
  G('twenty', 'now', 'map-trifold', 'Run twenty locations', 'You cannot walk to all of them in a day', 320, (g) => upTo(open(g).length, 20), (g) => open(g).length >= 9),
  G('serve3', 'now', 'users-three', 'Serve ten million people', 'More than live in the whole city', 420, (g) => upTo(served(g), 1e7), (g) => served(g) > 1e6),
  G('wk500', 'now', 'coins', 'Earn $500,000 in a week', 'All your companies together', 420, (g) => upTo(net(g), 500e3), (g) => net(g) > 80e3),
  G('forty', 'now', 'map-trifold', 'Run forty locations', 'There is always one of yours around the corner', 480, (g) => upTo(open(g).length, 40), (g) => open(g).length >= 18),
  G('wk1m', 'now', 'coins', 'Earn a million in a week', 'All your companies together', 650, (g) => upTo(net(g), 1e6), (g) => net(g) > 300e3),
  G('gift', 'now', 'hand-heart', 'Give something to the city', 'It stays on the map with your name', 200, (g) => (g.projects.length ? 1 : 0.1), (g) => g.you.cash > 200e3),
  G('collect', 'now', 'couch', 'Own five beautiful things', 'Your home should look like you', 160, (g) => upTo(g.you.items.length, 5), (g) => g.you.cash > 100e3),

  G('hq', 'next', 'building-office', 'Move into a head office', 'Finance, marketing and people get their own floors', 160, (g) => (mine(g).some((c) => c.hq.site) ? 1 : upTo(open(g).length, 4) * 0.6)),
  G('two', 'next', 'circles-three-plus', 'Run two kinds of business', 'They send customers to each other', 200, (g) => upTo(kinds(g).size, 2)),
  G('exec', 'next', 'users-four', 'Hire an executive', 'Somebody who thinks about the whole company', 180, (g) => (mine(g).some((c) => Object.keys(c.hq.exec).length) ? 1 : mine(g).some((c) => floor(c, 'exec')) ? 0.6 : 0.2), (g) => mine(g).some((c) => c.hq.site)),
  G('mil', 'next', 'sketch-logo', 'Be worth a million', 'On paper is fine', 200, (g) => logTo(worth(g), 5e4, 1e6)),
  G('ten%', 'next', 'chart-pie-slice', 'Own 10 % of somebody else’s company', 'Buy shares until the owners notice', 220, (g) => upTo(Math.max(0, ...live(g).filter((c) => !c.log.some((l) => l.t === 'Founded by you')).map((c) => stake(c, YOU))), 0.1), (g) => g.week > 15),
  G('tree', 'next', 'tree-structure', 'Let one company own another', 'You own the top, the top owns the rest', 240, (g) => (mine(g).some((c) => mine(g).some((d) => (d.holders[c.id] ?? 0) > d.shares * 0.5)) ? 1 : mine(g).length > 1 ? 0.5 : 0.1)),
  G('home', 'next', 'house-line', 'Move out of the studio', 'Goodbye, view of the wall', 180, (g) => (g.you.homes.length > 1 ? 1 : upTo(g.you.cash, 440e3) * 0.9)),
  G('three%', 'next', 'circles-three-plus', 'Run three kinds of business', '', 260, (g) => upTo(kinds(g).size, 3), (g) => kinds(g).size >= 2),
  G('take', 'next', 'handshake', 'Take over a company', 'More than half of the shares', 320, (g) => clamp(Math.max(0, ...live(g).filter((c) => !c.log.some((l) => l.t === 'Founded by you')).map((c) => stake(c, YOU) * 2)), g.stats.bought ? 1 : 0, 1)),
  G('boss', 'next', 'crown-simple', 'Hire a chief executive', 'A company that runs without you', 260, (g) => (mine(g).some((c) => c.ceo) ? 1 : 0.2), (g) => mine(g).some((c) => floor(c, 'exec'))),
  G('round', 'next', 'seal-check', 'Have one place that does everything well', 'Four stars in all four ratings', 300, (g) => upTo(Math.max(0, ...open(g).map((u) => Math.min(...u.r4))), 4), (g) => open(g).length >= 3),
  G('ipo', 'next', 'bell-ringing', 'Take a company public', 'Ring the bell on Wall Street', 380, (g) => (g.stats.ipos ? 1 : logTo(Math.max(1, ...mine(g).map((c) => cap(g, c))), 2e5, 5e6) * 0.8)),
  G('ten', 'next', 'sketch-logo', 'Be worth ten million', '', 340, (g) => logTo(worth(g), 1e6, 1e7), (g) => worth(g) > 1e6),
  G('name', 'next', 'flag-banner', 'Be a name that half of New York knows', 'Campaigns, good ratings and many signs', 340, (g) => upTo(Math.max(0, ...mine(g).map((c) => c.brand)), 0.5), (g) => mine(g).some((c) => c.brand > 0.1)),
  G('merge', 'next', 'arrows-merge', 'Merge two companies', 'Two of the same kind become one', 340, (g) => (g.stats.merged ? 1 : 0.2), (g) => g.stats.bought > 0),
  G('four', 'next', 'squares-four', 'Run all four businesses', 'Cafés, hotels, taxis and an airline', 420, (g) => upTo(kinds(g).size, 4), (g) => kinds(g).size >= 2),
  G('cabs', 'next', 'taxi', 'Have a hundred cars on the road', 'All depots together', 360, (g) => upTo(open(g).reduce((t, u) => t + (u.kind === 'taxi' ? carsOf(u) : 0), 0), 100), (g) => kinds(g).has('taxi')),
  G('marble', 'next', 'bed', 'Run a hotel with five stars', 'Marble, a pool and somebody who remembers names', 400, (g) => upTo(Math.max(0, ...open(g).map((u) => (u.kind === 'hotel' ? u.cfg.star : 0))), 5), (g) => kinds(g).has('hotel')),
  G('divs', 'next', 'hand-coins', 'Receive $250,000 in dividends at once', 'Companies pay at the end of a quarter', 380, (g) => upTo(g.flags.bestDiv ?? 0, 250e3), (g) => (g.flags.bestDiv ?? 0) > 20e3),
  G('fly', 'next', 'airplane-takeoff', 'Fly to eight cities', '', 320, (g) => upTo(Math.max(0, ...units(g).map((u) => (u.kind === 'airline' ? Object.keys(u.cfg.routes).length : 0))), 8), (g) => kinds(g).has('airline')),
  G('ocean', 'next', 'globe-hemisphere-west', 'Fly across the Atlantic', 'Only the large aircraft get there', 360, (g) => upTo(Math.max(0, ...units(g).flatMap((u) => (u.kind === 'airline' ? Object.keys(u.cfg.routes).map((r) => KM[r]) : [0]))), 5500), (g) => kinds(g).has('airline')),
  G('clean', 'next', 'scales', 'Owe nobody anything', 'Ten locations and not a single loan', 320, (g) => {
    const debt = mine(g).reduce((t, c) => t + c.books.loans, 0) + g.you.debt;
    return debt < 1 ? upTo(open(g).length, 10) : 0.5 * upTo(mine(g).reduce((t, c) => t + Math.max(0, c.books.cash), 0) + g.you.cash, debt * 1.5) + 0.4 * upTo(open(g).length, 10);
  }, (g) => open(g).length >= 8),
  G('hundred', 'next', 'sketch-logo', 'Be worth a hundred million', '', 600, (g) => logTo(worth(g), 1e7, 1e8), (g) => worth(g) > 1e7),
  G('every', 'next', 'certificate', 'Own every share of a company you took over', 'Nobody left to ask', 380, (g) => Math.max(0, ...taken(g).filter((c) => !c.dead).map((c) => stake(c, YOU))), (g) => g.stats.bought > 0),
  G('fleet', 'next', 'airplane-in-flight', 'Have a fleet of ten aircraft', '', 480, (g) => upTo(units(g).reduce((t, u) => t + (u.kind === 'airline' ? u.cfg.planes.length : 0), 0), 10), (g) => kinds(g).has('airline')),
  G('three_ceo', 'next', 'user-switch', 'Let three companies run without you', 'Each with its own chief executive', 480, (g) => upTo(mine(g).filter((c) => c.ceo).length, 3), (g) => mine(g).some((c) => c.ceo)),
  G('own10', 'next', 'vault', 'Have ten million of your own', 'In your private account', 460, (g) => logTo(g.you.cash, 1e5, 1e7), (g) => worth(g) > 2e7),
  G('half', 'next', 'sketch-logo', 'Be worth half a billion', '', 900, (g) => logTo(worth(g), 1e8, 5e8), (g) => worth(g) > 1e8),
  G('rich10', 'next', 'ranking', 'Enter the ten richest', 'The Ledger prints the list', 700, (g) => clamp(1 - (richList(g).findIndex((r) => r.you) - 9) / 10, 0, 1), (g) => worth(g) > 3e7),

  G('press', 'dream', 'newspaper', 'Own The Empire Ledger', 'Good news travels faster when it is yours', 800, (g) => (g.cos.empire && yours(g, 'empire') ? 1 : logTo(worth(g), 1e5, 6e7) * 0.9)),
  G('house', 'dream', 'crown-simple', 'Control ten companies', 'A real house of brands', 900, (g) => upTo(mine(g).length, 10)),
  G('city', 'dream', 'coffee', 'Own half of the city’s cafés', '', 900, (g) => {
    const all = live(g).flatMap((c) => c.units.filter((u) => u.kind === 'coffee' && u.build <= 0));
    return clamp((all.filter((u) => yours(g, u.co)).length / Math.max(1, all.length)) * 2, 0, 1);
  }, (g) => g.stats.opened > 0),
  G('allover', 'dream', 'map-trifold', 'Be in every neighbourhood', 'From Harlem to the airport', 1200, (g) => upTo(areas(g), Object.keys(AREAS).length), (g) => areas(g) >= 8),
  G('lead', 'dream', 'medal', 'Lead all four businesses', 'More sales than any other owner in each of them', 2000, (g) => leads(g) / 4, (g) => kinds(g).size >= 3),
  G('gifts', 'dream', 'hand-heart', 'Give the city five gifts', 'New York remembers', 1400, (g) => upTo(g.projects.length, 5), (g) => g.projects.length > 0),
  G('museum', 'dream', 'couch', 'Own twelve beautiful things', 'Nobody needs a dinosaur. You have one', 1000, (g) => upTo(g.you.items.length, 12), (g) => g.you.items.length >= 4),
  G('bil', 'dream', 'sketch-logo', 'Be worth a billion', 'Three commas', 1500, (g) => logTo(worth(g), 1e5, 1e9)),
  G('sky', 'dream', 'house-line', 'Live on the 88th floor', '', 1000, (g) => (g.you.homes.includes('home7') ? 1 : logTo(worth(g), 1e6, 1.2e8) * 0.9), (g) => worth(g) > 5e6),
  G('merrick', 'dream', 'acorn', 'Take over Merrick Holdings', 'Walter will be furious, then proud', 1800, (g) => (g.cos.merrick ? clamp(stake(g.cos.merrick, YOU) * 2, 0, 1) : 1), (g) => worth(g) > 5e7),
  G('rivals', 'dream', 'sword', 'Take over a rival in every business', '', 1800, (g) => new Set(taken(g).map((c) => c.sector).filter((s) => KINDS.includes(s as Industry))).size / 4, (g) => g.stats.bought > 0),
  G('arena', 'dream', 'ticket', 'Your name on the arena', '', 1500, (g) => (g.projects.includes('stadium') ? 1 : logTo(worth(g), 1e6, 3e8) * 0.9), (g) => worth(g) > 2e7),
  G('first', 'dream', 'trophy', 'Be the richest person in New York', '', 3000, (g) => {
    const l = richList(g);
    return l[0].you ? 1 : logTo(worth(g), 1e6, l[0].worth);
  }),
  G('tenbil', 'dream', 'sketch-logo', 'Be worth ten billion', 'You could buy the bridge', 4000, (g) => logTo(worth(g), 1e8, 1e10), (g) => worth(g) > 5e8),
];
// two goals share the number ten: keep ids unique
for (const [i, x] of GOALS.entries()) if (GOALS.findIndex((y) => y.id === x.id) !== i) x.id = `${x.id}_${x.tier}`;
export const GOAL = Object.fromEntries(GOALS.map((x) => [x.id, x]));

const BOARD: [Tier, number][] = [['now', 3], ['next', 3], ['dream', 2]];
/** The first few open goals of each size, so that there is always a choice of what to work on. */
export function goalBoard(g: Game): Goal[] {
  return BOARD.flatMap(([t, n]) => GOALS.filter((q) => q.tier === t && !g.goals.includes(q.id) && (!q.when || q.when(g))).slice(0, n));
}
/** Goals that the start already fulfils are no achievement. */
export function skipReached(g: Game) {
  for (const x of GOALS) if ((!x.when || x.when(g)) && x.at(g) >= 0.9999) g.goals.push(x.id);
}
export const levelXp = (l: number) => Math.round(120 * (l - 1) + 55 * (l - 1) ** 1.75);
export const titleOf = (l: number) => TITLES[Math.min(TITLES.length - 1, Math.floor((l + 1) / 2))];
export function gainXp(g: Game, x: number): boolean {
  g.you.xp += x;
  let up = false;
  while (g.you.xp >= levelXp(g.you.level + 1)) {
    g.you.level++;
    up = true;
  }
  if (up) offerPerks(g);
  return up;
}
/** Perks not yet chosen for the levels already reached. */
export const perksDue = (g: Game) => Math.max(0, g.you.level - 1 - (g.flags.picked ?? 0));
export function offerPerks(g: Game) {
  if (g.you.offer?.length || perksDue(g) <= 0) return;
  const tier = g.you.level >= 12 ? 3 : g.you.level >= 5 ? 2 : 1;
  const left = PERKS.filter((p) => !g.you.perks.includes(p.id) && p.tier <= tier);
  g.you.offer = left.length ? shuffle(g, left).slice(0, 3).map((p) => p.id) : null;
  if (!left.length) g.flags.picked = (g.flags.picked ?? 0) + perksDue(g);
}
export function choosePerk(g: Game, id: string) {
  if (!g.you.offer?.includes(id) || !PERK[id]) return;
  g.you.perks.push(id);
  // the calendar is tidy from today on
  if (id === 'time') g.you.time++;
  g.flags.picked = (g.flags.picked ?? 0) + 1;
  g.you.offer = null;
  offerPerks(g);
}
/** Finish every goal that is reached, in any order. Returns the ids. */
export function checkGoals(g: Game): string[] {
  const done: string[] = [];
  for (const x of GOALS) {
    if (g.goals.includes(x.id) || (x.when && !x.when(g)) || x.at(g) < 0.9999) continue;
    g.goals.push(x.id);
    done.push(x.id);
    gainXp(g, x.xp);
  }
  return done;
}
