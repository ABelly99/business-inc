/** The rhythm of the game: start, one week after another, results, celebrations, saving. */
import { signal } from '@preact/signals';
import { sfx } from '../audio/sound';
import { found, type Look } from '../sim/actions';
import { newGame, type NewGame } from '../sim/game';
import { GOAL } from '../sim/goals';
import { mine, YOU, yours } from '../sim/own';
import { money, waiting } from '../sim/say';
import type { Company, Game, Unit, Vow, WeekReport } from '../sim/types';
import { nextWeek } from '../sim/week';
import { justKept, reached } from '../sim/year';
import { city, refresh } from './city';
import { buzz } from './haptics';
import * as saves from './saves';
import { bump, calm, closeSheets, layers, now, onDirty, playing, setGame, sheet, slot, toast, toMap } from './state';

/** Full-screen moments, one after the other. */
export type Moment =
  | { k: 'paper'; n: number }
  | { k: 'level'; level: number }
  | { k: 'ribbon'; unit: string }
  | { k: 'bell'; co: string; pop: number }
  | { k: 'merge'; a: string; b: string }
  /** the promise of the year has come true */
  | { k: 'kept'; v: Vow }
  /** the review of one of your years */
  | { k: 'year'; n: number }
  | { k: 'win'; title: string; text: string };
export const moments = signal<Moment[]>([]);
export const cheer = (m: Moment) => {
  moments.value = [...moments.value, m];
};
export const nextMoment = () => {
  moments.value = moments.value.slice(1);
  if (!moments.value.length) after();
};
export const busy = signal(false);
/** number of weeks in a row while the button is held */
export const rush = signal(0);
let report: WeekReport | null = null;
function after() {
  if (!report) return;
  report = null;
  sheet('week');
}

export const unitOf = (g: Game, id: string): { c: Company; u: Unit } | null => {
  for (const cid of g.order) {
    const c = g.cos[cid];
    const u = c?.units.find((x) => x.id === id);
    if (c && !c.dead && u) return { c, u };
  }
  return null;
};
/** Who is at an address. */
export function tenant(g: Game, site: string): { c: Company; u: Unit | null } | null {
  for (const cid of g.order) {
    const c = g.cos[cid];
    if (!c || c.dead) continue;
    const u = c.units.find((x) => x.site === site);
    if (u && u.kind !== 'airline') return { c, u };
    if (c.hq.site === site) return { c, u: null };
  }
  return null;
}
export const myUnits = (g: Game) => mine(g).flatMap((c) => c.units.map((u) => ({ c, u })));
/** The company shown in the corner of the map. */
export function focusOf(g: Game): Company | null {
  const c = g.cos[g.focus];
  if (c && !c.dead && yours(g, c.id)) return c;
  return mine(g).sort((a, b) => b.units.length - a.units.length)[0] ?? null;
}

// ---------- start and stop ----------
export function begin(o: NewGame, look: Look, money0: number, at: number): string | null {
  const g = newGame(o);
  const c = found(g, YOU, look, 'coffee', money0);
  if (typeof c === 'string') return c;
  g.tut = 1;
  level = g.you.level;
  slot.value = at;
  setGame(g);
  announce(reached(g));
  refresh(g);
  saves.soon(100);
  void saves.keep();
  return null;
}
export async function resume(at: number): Promise<boolean> {
  await saves.settle();
  const g = await saves.load(at);
  if (!g) return false;
  level = g.you.level;
  slot.value = at;
  setGame(g);
  refresh(g);
  return true;
}
export async function leave() {
  await saves.settle();
  toMap();
  setGame(null);
}
/** Delete a career for good. When it is the open one, the title comes up. */
export async function erase(at: number) {
  if (playing.value && slot.value === at) {
    toMap();
    setGame(null);
  }
  await saves.settle();
  await saves.wipe(at);
}
// a slider changes the game sixty times a second; the city follows a little later
let redraw = 0;
let level = 0;
/** Goals that have just been reached, shown one after the other at the top of the screen. */
export const wins = signal<string[]>([]);
export const announce = (ids: string[]) => {
  if (ids.length) wins.value = [...wins.value, ...ids.filter((i) => GOAL[i])];
};
onDirty(() => {
  const g0 = now();
  if (g0 && !busy.value) {
    const ids = reached(g0);
    announce(ids);
    const v = ids.includes('vow') && justKept(g0);
    if (v) cheer({ k: 'kept', v: { ...v } });
    if (level && g0.you.level > level) cheer({ k: 'level', level: g0.you.level });
    level = g0.you.level;
  }
  if (!redraw) redraw = window.setTimeout(() => {
    redraw = 0;
    const g = now();
    if (g && !busy.value) refresh(g);
  }, 140);
  saves.soon();
});
let warned = false;
saves.watch(() => (playing.value ? { g: now(), slot: slot.value } : null), () => {
  if (warned) return;
  warned = true;
  toast('This browser does not save the game. Keep a copy: Settings, Keep a copy.', 'bad');
});

// ---------- the week ----------
/** Reasons to stop while the button is held down. */
function stops(g: Game, r: WeekReport, ups: boolean): boolean {
  return ups || g.week % 52 === 0 || r.goals.length > 0 || waiting(g).length > 0 || r.notes.some((n) => n.tone === 'bad') || (r.paper && !!g.papers[g.papers.length - 1]?.items[0]?.big);
}
export async function playWeek(fast = false): Promise<'go' | 'stop'> {
  const g = now();
  if (!g || busy.value) return 'stop';
  busy.value = true;
  closeSheets();
  for (const l of layers.value) if (l.kind === 'room' && !l.out) toMap();
  const lvl = g.you.level;
  if (!fast) sfx('week');
  buzz('key');
  const r = nextWeek(g);
  saves.quick();
  const long = calm() ? 0.5 : fast ? 0.75 : 2.1;
  if (city) {
    const own = [...r.units].sort((a, b) => Math.abs(b.profit) - Math.abs(a.profit));
    const vis = own.filter((u) => {
      const [x, y] = city!.screenOf(u.site);
      return x > 0 && x < city!.cam.w && y > 60 && y < city!.cam.h - 80;
    }).slice(0, 9);
    vis.forEach((u, i) => {
      const d = long * 0.2 + (i / Math.max(1, vis.length)) * long * 0.6;
      city!.money(u.site, `${u.profit < 0 ? '-' : '+'}${money(Math.abs(u.profit)).replace('−', '')}`, u.profit >= 0, d);
      if (u.profit > 0) setTimeout(() => sfx('coin'), d * 1000);
    });
    await Promise.race([city.playWeek(long), new Promise((ok) => setTimeout(ok, long * 1000 + 1500))]);
  }
  busy.value = false;
  refresh(g);
  level = g.you.level;
  bump();
  void saves.flush();
  const opened = r.units.map((u) => unitOf(g, u.unit)).filter((x) => x && x.u.opened === g.week);
  const ups = g.you.level > lvl;
  announce(r.goals);
  // the last week of a year has its own evening, the newspaper and the promise that was kept are part of it
  const eve = g.week % 52 === 0 && g.years.length > 0;
  const big = !eve && r.paper && !!g.papers[g.papers.length - 1]?.items[0]?.big;
  const kept = !eve && justKept(g);
  const stop = stops(g, r, ups) || opened.length > 0;
  if (fast && !stop) return 'go';
  rush.value = 0;
  const list: Moment[] = [];
  for (const x of opened.slice(0, 1)) if (x) list.push({ k: 'ribbon', unit: x.u.id });
  if (big) list.push({ k: 'paper', n: g.papers.length - 1 });
  if (kept) list.push({ k: 'kept', v: { ...kept } });
  if (ups) list.push({ k: 'level', level: g.you.level });
  if (eve) list.push({ k: 'year', n: g.years.length - 1 });
  report = r;
  if (opened[0] && city) {
    const site = opened[0].u.site;
    city.focusSite(site, 4.2);
    setTimeout(() => {
      city?.celebrate(site);
      sfx('good');
      buzz('big');
    }, calm() ? 0 : 650);
    setTimeout(() => {
      if (moments.value[0]?.k !== 'year') city?.focusSite(null);
    }, 5200);
  }
  if (list.length) setTimeout(() => {
    // a tap in the meantime may have opened something or moved the map
    if (opened[0]) {
      toMap();
      city?.focusSite(opened[0].u.site, 4.2);
    }
    moments.value = [...moments.value, ...list];
  }, opened.length ? 1700 : 250);
  else after();
  return 'stop';
}
/** Keep going while the finger stays on the button. */
export async function rushWeeks(held: () => boolean) {
  let n = 0;
  while (held() || n === 0) {
    rush.value = ++n;
    if ((await playWeek(true)) === 'stop') return;
    await new Promise((ok) => setTimeout(ok, 60));
  }
  rush.value = 0;
  if (now()) sheet('week');
}
