/** Once a year: what the last twelve months were, and one promise for the next twelve. */
import type { Glyph } from '../data/glyphs';
import { PROJECTS } from './data/life';
import { freeSites } from './delegate';
import { score } from './eval';
import { checkGoals, gainXp, GOALS, levelXp, slices } from './goals';
import { cap } from './market';
import { mine } from './own';
import { clamp } from './rng';
import { dateOf, money, pct } from './say';
import type { Game, Industry, Vow, VowKind, Year, YearPlace } from './types';
import { richList, worth } from './wealth';

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const inWords = (n: number) => NUMBER[n] ?? String(n);
/** A sum that is easy to remember, close to the given one. */
export function tidy(x: number): number {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, x)));
  return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].reduce((a, b) => (Math.abs(b * p - x) < Math.abs(a * p - x) ? b : a)) * p;
}
const places = (g: Game) => mine(g).flatMap((c) => c.units.filter((u) => u.build <= 0));
const kinds = (g: Game) => [...new Set(places(g).map((u) => u.kind))];
const debts = (g: Game) => mine(g).reduce((t, c) => t + c.books.loans, 0) + g.you.debt;
const sum = (a: number[]) => a.reduce((t, x) => t + x, 0);

interface Def {
  /** bigger, better or bolder: a year begins with one of each to choose from */
  lane: 0 | 1 | 2;
  icon: Glyph;
  /** the number that the promise is about, as it is today */
  now: (g: Game) => number;
  /** what that number should become in the year after `y`, or nothing when the promise makes no sense */
  aim: (g: Game, now: number, y: Year) => number | null;
  /** reads on after "In 2028 I will" */
  text: (goal: number, more: number) => string;
  /** where it stands, or what to know about it */
  so: (now: number, v: Vow, g: Game) => string;
  /** the same on the day of the choice, when nothing has happened yet */
  first?: (y: Year) => string;
}
/** How much larger a fast career may become in a year: half as fast as the year before, but never crawling. */
const pace = (y: Year, slow: number, fast: number) => clamp(1 + (y.worth[y.worth.length - 1] / Math.max(1e4, y.worth[0]) - 1) * 0.5, slow, fast);
export const VOWS: Record<VowKind, Def> = {
  open: {
    lane: 0, icon: 'map-trifold', now: (g) => g.stats.opened,
    aim: (g, now, y) => {
      const n = clamp(Math.round(y.opened * 0.8) + 1, 2, 12);
      return sum(kinds(g).filter((k) => k !== 'airline').map((k) => freeSites(g, k).length)) > n + 4 ? now + n : null;
    },
    text: (_, more) => `open ${inWords(more)} more places`, so: (now, v) => `${now - v.from} of ${v.goal - v.from} opened`, first: (y) => (y.opened ? `Last year you opened ${inWords(y.opened)}` : 'Last year you opened none'),
  },
  worth: {
    lane: 0, icon: 'sketch-logo', now: worth, aim: (_, now, y) => (now > 5e4 ? tidy(now * pace(y, 1.25, 2.6)) : null),
    text: (goal) => `be worth ${money(goal)}`, so: (now) => `Worth ${money(now)} so far`,
  },
  best: {
    lane: 0, icon: 'coins', now: (g) => g.stats.bestWeek, aim: (_, now, y) => (now > 2e3 ? tidy(now * pace(y, 1.3, 2.2)) : null),
    text: (goal) => `earn ${money(goal)} in a single week`, so: (now) => `Best week so far: ${money(now)}`,
  },
  stars: {
    lane: 1, icon: 'star', now: (g) => sum(places(g).map(score)) / Math.max(1, places(g).length),
    // good people and a nicer room bring about a tenth, everything at once two
    aim: (g, now) => (places(g).length > 1 && now < 4.3 ? Math.ceil((now + (now < 3.4 ? 0.2 : 0.06)) * 10) / 10 : null),
    text: (goal) => `lift my places to ${goal.toFixed(1)} stars`, so: (now) => `${now.toFixed(1)} stars on average`,
  },
  lazy: {
    lane: 1, icon: 'users', now: (g) => places(g).filter((u) => u.mgr).length / Math.max(1, places(g).length), aim: (g, now) => (places(g).length > 2 && now < 0.75 ? 1 : null),
    text: () => 'have a manager in every place', so: (now) => (now > 0 ? `${pct(now)} of them have one` : 'Nobody has one yet'),
  },
  debt: {
    lane: 1, icon: 'scales', now: debts, aim: (_, now, y) => (now > 6e4 && now < y.earned * 1.5 ? 0 : null),
    text: () => 'owe nobody anything', so: (now) => `${money(now)} still to pay back`,
  },
  goals: {
    lane: 1, icon: 'seal-check', now: (g) => g.goals.length,
    aim: (_, now, y) => {
      const n = clamp(Math.round(y.goals * 0.5), 3, 12);
      return GOALS.length - now > n + 5 ? now + n : null;
    },
    text: (_, more) => `reach ${inWords(more)} goals`, so: (now, v) => `${now - v.from} of ${v.goal - v.from} reached`, first: (y) => (y.goals ? `Last year you reached ${inWords(y.goals)}` : 'Last year you reached none'),
  },
  known: {
    lane: 1, icon: 'flag-banner', now: (g) => Math.max(0, ...mine(g).map((c) => c.brand)), aim: (_, now) => (now > 0.04 && now < 0.7 ? Math.ceil((now + 0.1) * 20) / 20 : null),
    text: (goal) => `be a name that ${pct(goal)} of New York knows`, so: (now) => `${pct(now)} so far`,
  },
  kind: {
    lane: 2, icon: 'circles-three-plus', now: (g) => kinds(g).length, aim: (g, now) => (now > 0 && now < 4 && worth(g) > 6e5 ? now + 1 : null),
    text: () => 'start a business that is new to me',
    so: (_, _v, g) => `Still to try: ${['cafés', 'hotels', 'taxis', 'an airline'].filter((_x, i) => !kinds(g).includes((['coffee', 'hotel', 'taxi', 'airline'] as const)[i])).join(', ')}`,
  },
  buy: {
    lane: 2, icon: 'handshake', now: (g) => g.stats.bought, aim: (g, now, y) => (worth(g) > 4e6 ? now + (y.bought > 2 ? 3 : y.bought > 1 ? 2 : 1) : null),
    text: (_, more) => (more > 1 ? `take over ${inWords(more)} companies` : 'take over a company'), so: (now, v) => (now > v.from ? `${now - v.from} of ${v.goal - v.from}` : 'More than half of the shares, the rest can wait'),
  },
  rank: {
    lane: 2, icon: 'ranking', now: (g) => richList(g).findIndex((r) => r.you) + 1,
    aim: (_, now) => (now > 1 ? now - (now > 12 ? 2 : 1) : null),
    text: (goal) => (goal < 2 ? 'be the richest person in New York' : `be among the ${goal} richest`), so: (now) => `Place ${now} at the moment`,
  },
  slices: {
    lane: 2, icon: 'briefcase', now: (g) => sum(slices(g)), aim: (g, now) => (worth(g) > 8e5 ? tidy(Math.max(worth(g) * 0.1, now * 1.6)) : null),
    text: (goal) => `own ${money(goal)} of other people’s companies`, so: (now) => `${money(now)} so far`,
  },
  gift: {
    lane: 2, icon: 'hand-heart', now: (g) => g.projects.length,
    aim: (g, now) => (PROJECTS.some((p) => !g.projects.includes(p.id) && p.price < worth(g) * 0.12) ? now + 1 : null),
    text: () => 'give something to the city', so: () => 'It stays on the map with your name',
  },
  ipo: {
    lane: 2, icon: 'bell-ringing', now: (g) => g.stats.ipos, aim: (g, now) => (!now && mine(g).some((c) => c.listed === null && cap(g, c) > 3e6) ? 1 : null),
    text: () => 'take a company public', so: () => 'Ring the bell on Wall Street',
  },
};
export const vowText = (v: Vow) => VOWS[v.k].text(v.goal, Math.abs(v.goal - v.from));
export const vowNow = (g: Game, v: Vow) => VOWS[v.k].so(v.got ?? VOWS[v.k].now(g), v, g);
/** The line under a promise that nobody has made yet. */
export const vowHint = (g: Game, v: Vow) => VOWS[v.k].first?.(g.years[g.years.length - 1]) ?? vowNow(g, v);
/** 0..1. Some numbers should go down: debts, or a place on the rich list. */
export const vowAt = (g: Game, v: Vow) => (v.kept ? 1 : clamp(((v.got ?? VOWS[v.k].now(g)) - v.from) / (v.goal - v.from || 1), 0, 1));

/** Three promises for the year that begins. The same career always gets the same three. */
export function offers(g: Game, y: Year): Vow[] {
  const step = levelXp(g.you.level + 1) - levelXp(g.you.level);
  const all = (Object.keys(VOWS) as VowKind[]).flatMap((k) => {
    const d = VOWS[k];
    const from = d.now(g);
    const goal = d.aim(g, from, y);
    if (goal === null || goal === from) return [];
    let h = Math.imul(g.seed ^ (y.y * 7919), 0x5bd1e995);
    for (const ch of k) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
    // not the same one twice in a row; whoever knows one business only should hear about the others first
    const w = ((h ^ (h >>> 15)) >>> 0) / 2 ** 32 - (y.vow?.k === k ? 2 : 0) + (k === 'kind' && from < 2 ? 1 : 0);
    return [{ w, lane: d.lane, v: { k, from, goal, xp: Math.round((step * [0.7, 0.65, 0.9][d.lane]) / 10) * 10 } as Vow }];
  }).sort((a, b) => b.w - a.w);
  const first = [0, 1, 2].map((l) => all.find((x) => x.lane === l)).filter((x) => !!x);
  return [...first, ...all.filter((x) => !first.includes(x))].slice(0, 3).map((x) => x.v);
}
/** Make one of the promises, or none. */
export function pledge(g: Game, k: VowKind | null) {
  const v = g.vows?.find((x) => x.k === k);
  if (k && !v) return;
  g.vow = v ?? null;
  g.vows = null;
}
/** The promise has come true: the points arrive at once and not at the end of the year. */
function keepVow(g: Game): boolean {
  const v = g.vow;
  if (!v || v.kept || vowAt(g, v) < 0.9999) return false;
  v.kept = g.week;
  gainXp(g, v.xp);
  return true;
}
/** Everything that has just been reached: goals, and `vow` for the promise of the year. */
export function reached(g: Game): string[] {
  const done: string[] = checkGoals(g);
  if (keepVow(g)) done.push('vow');
  return done;
}

/** Remember where the counters stand on the first day of a year. */
export function startYear(g: Game) {
  g.since = {
    w: g.week, worth: worth(g), rank: richList(g).findIndex((r) => r.you) + 1, goals: g.goals.length, opened: g.stats.opened, hires: g.stats.hires, bought: g.stats.bought,
    letters: g.flags.answered ?? 0, served: { ...g.stats.served }, earned: 0,
  };
}
function ranking(g: Game): YearPlace[] {
  return mine(g).flatMap((c) => c.units.filter((u) => u.hist.length).map((u) => {
    // what a place earned before you bought the company is not your year
    const n = Math.min(g.week - g.since.w, g.week - (g.flags[`took_${c.id}`] ?? 0), u.hist.length);
    return {
      site: u.site, co: c.name, color: c.color, glyph: c.glyph, kind: u.kind, profit: Math.round(sum(u.hist.slice(u.hist.length - n).map((h) => h.p))), score: Math.round(score(u) * 10) / 10,
      ...(u.mgr && { boss: { name: u.mgr.name, face: u.mgr.face } }),
    };
  })).sort((a, b) => b.profit - a.profit);
}
/** The last week of a year is over: write it down, and think about the next one. */
export function closeYear(g: Game): Year {
  const s = g.since;
  const line = g.you.worth.slice(-(g.week - s.w + 1));
  const step = Math.max(1, (line.length - 1) / 26);
  const all = ranking(g);
  const y: Year = {
    y: dateOf(g.week - 1).year,
    worth: Array.from({ length: Math.min(27, line.length) }, (_, i) => Math.round(line[Math.round(i * step)])),
    rank: [s.rank, richList(g).findIndex((r) => r.you) + 1], earned: Math.round(s.earned),
    places: all.length > 4 ? [...all.slice(0, 3), all[all.length - 1]] : all, of: all.length,
    served: Object.fromEntries((Object.keys(g.stats.served) as Industry[]).map((k) => [k, Math.round(g.stats.served[k] - s.served[k])]).filter(([, n]) => (n as number) > 0)),
    opened: g.stats.opened - s.opened, hires: g.stats.hires - s.hires, bought: g.stats.bought - s.bought, letters: (g.flags.answered ?? 0) - s.letters, goals: g.goals.length - s.goals,
  };
  if (g.vow) y.vow = { ...g.vow, got: VOWS[g.vow.k].now(g) };
  g.years.push(y);
  g.vow = null;
  g.vows = offers(g, y);
  startYear(g);
  return y;
}
/** weeks in which the promises for a new year stay on the table */
export const VOW_WEEKS = 8;
/** The weekly look at the calendar. */
export function yearWeek(g: Game) {
  if (g.week % 52 === 0) closeYear(g);
  else if (g.vows && g.week - g.since.w > VOW_WEEKS) g.vows = null;
}

/** The promise that has come true in the week that just ended, also when that week was the last one of its year. */
export function justKept(g: Game): Vow | null {
  const v = g.vow ?? g.years[g.years.length - 1]?.vow;
  return v?.kept === g.week ? v : null;
}

// ---------- pictures for large numbers ----------
/** How far a line of people reaches, in kilometres from the door. */
const LINE: [number, string][] = [
  [1.8, 'across the Brooklyn Bridge'], [21.6, 'from one end of Manhattan to the other'], [130, 'to Philadelphia'], [306, 'to Boston'], [530, 'to Montreal'], [1145, 'to Chicago'], [1757, 'to Miami'], [3940, 'to Los Angeles'], [5570, 'to London, the last part with wet feet'],
];
const times = (n: number) => (n < 1.75 ? 'once' : n < 2.5 ? 'twice' : `${Math.round(n)} times`);
/** What the guests of a year would look like. Nothing when the number is too small for a picture. */
export function picture(kind: Industry, n: number, year: number): string {
  if (kind === 'coffee') {
    // sixty centimetres for everybody
    const to = LINE.filter(([km]) => km <= n * 6e-4).pop();
    return to ? `In one line they would stand all the way ${to[1]}.` : '';
  }
  if (kind === 'hotel') {
    const y = n / 365;
    return y > 60 ? `One guest alone would have had to check in in ${year - Math.round(y)}.` : y >= 1.75 ? `One guest alone would have stayed for ${Math.round(y)} years.` : y > 0.2 ? `One guest alone would have stayed for ${Math.round(y * 12)} months.` : '';
  }
  if (kind === 'taxi') {
    const km = n * 4.2;
    return km > 7.6e5 ? `Together as far as the Moon and back${km < 1.35e6 ? '' : `, ${times(km / 7.688e5)}`}.` : km > 6e4 ? `Together ${times(km / 40075)} round the world.` : km > 9e3 ? `Together as far as Los Angeles and back${km < 1.6e4 ? '' : `, ${times(km / 8980)}`}.` : '';
  }
  const full = n / 5e4;
  return full >= 1.5 ? `They would fill a stadium ${times(full)}.` : n > 2500 ? `They would fill every seat in ${Math.round(n / 1250)} theatres.` : '';
}
