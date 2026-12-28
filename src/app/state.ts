/** The bridge between the simulation and the screens: one game, one version counter, one stack of open screens. */
import { signal } from '@preact/signals';
import { Component } from 'preact';
import type { Game } from '../sim/types';
import { buzz } from './haptics';
import { type Sfx, sfx } from '../audio/sound';

// ---------- the game ----------
let game: Game | null = null;
/** Goes up by one after every change, so that every screen that reads it is drawn again. */
export const tick = signal(0);
// The game is one object that changes in place. The signals library skips every component whose props look the same as before,
// which would leave old numbers on the screen. So a change redraws everything that is open.
Component.prototype.shouldComponentUpdate = () => true;

export const playing = signal(false);
export const slot = signal(1);
let dirty: () => void = () => {};
export const onDirty = (f: () => void) => {
  dirty = f;
};
export function setGame(g: Game | null) {
  game = g;
  // a screen that is still sliding away has nothing left to show
  if (!g) layers.value = [];
  playing.value = !!g;
  tick.value++;
}
/** For components: reading the game also subscribes to changes. */
export function useGame(): Game {
  void tick.value;
  return game as Game;
}
/** For event handlers. */
export const now = () => game as Game;
export const bump = () => {
  tick.value++;
  dirty();
};
/** Run something from src/sim that returns null or a sentence that says why not. */
export function run(f: (g: Game) => unknown, sound: Sfx | null = 'tap'): boolean {
  if (!game) return false;
  const r = f(game);
  if (typeof r === 'string') {
    toast(r, 'bad');
    sfx('no');
    buzz('no');
    return false;
  }
  if (sound) sfx(sound);
  buzz('tap');
  bump();
  return true;
}

// ---------- open screens ----------
export interface Place {
  /** name in the list of rooms or sheets */
  k: string;
  id?: string;
  tab?: string;
  arg?: string;
}
export interface Layer extends Place {
  key: number;
  kind: 'room' | 'sheet';
  out?: boolean;
}
export const layers = signal<Layer[]>([]);
let n = 0;
/**
 * One entry of our own in the history of the browser. The back gesture takes that entry first, which closes a screen instead
 * of leaving the game. We only ever add it and never go back ourselves: a step back and a new screen at the same moment
 * would otherwise lead out of the page.
 */
let fenced = typeof history !== 'undefined' && history.state?.bi === 1;
const fence = () => {
  if (fenced) return;
  history.pushState({ bi: 1 }, '');
  fenced = true;
};
export const top = () => {
  const l = layers.value.filter((x) => !x.out);
  return l[l.length - 1] as Layer | undefined;
};
const onChange: (() => void)[] = [];
export const onLayers = (f: () => void) => onChange.push(f);
const changed = () => {
  for (const f of onChange) f();
};
function open(kind: Layer['kind'], p: Place, sound: Sfx) {
  const t = top();
  if (t && t.kind === kind && t.k === p.k && t.id === p.id && !p.tab) return;
  layers.value = [...layers.value, { ...p, key: ++n, kind }];
  sfx(sound);
  fence();
  changed();
}
export const room = (k: string, id?: string, tab?: string, arg?: string) => open('room', { k, id, tab, arg }, 'open');
export const sheet = (k: string, id?: string, arg?: string) => open('sheet', { k, id, arg }, 'sheet');
function drop(key: number) {
  layers.value = layers.value.map((l) => (l.key === key ? { ...l, out: true } : l));
  changed();
  setTimeout(() => {
    layers.value = layers.value.filter((l) => l.key !== key);
  }, 230);
}
/** Close the topmost screen. */
export function back() {
  const t = top();
  if (!t) return;
  sfx('close');
  drop(t.key);
}
/** Close everything and return to the map. */
export function toMap() {
  const l = layers.value.filter((x) => !x.out);
  if (!l.length) return;
  sfx('close');
  for (const x of l) drop(x.key);
}
/** Close all sheets, keep the rooms. */
export function closeSheets() {
  for (const x of layers.value) if (x.kind === 'sheet' && !x.out) drop(x.key);
}
export function setTab(key: number, tab: string) {
  layers.value = layers.value.map((l) => (l.key === key ? { ...l, tab } : l));
}
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (e) => {
    fenced = e.state?.bi === 1;
    if (fenced) return;
    if (top()) {
      back();
      fence();
    } else if (playing.value) toast('Go back once more to leave the game');
  });
}

// ---------- short messages ----------
export interface Note {
  key: number;
  t: string;
  tone: 'good' | 'bad' | 'info';
}
export const notes = signal<Note[]>([]);
export function toast(t: string, tone: Note['tone'] = 'info') {
  const key = ++n;
  notes.value = [...notes.value.filter((x) => x.t !== t).slice(-2), { key, t, tone }];
  setTimeout(() => {
    notes.value = notes.value.filter((x) => x.key !== key);
  }, 2600 + t.length * 28);
}

// ---------- settings ----------
export interface Settings {
  sound: number;
  music: number;
  haptics: boolean;
  calm: boolean;
  text: number;
  save: boolean;
  /** Ruth speaks up when something new is possible */
  tips: boolean;
}
const KEY = 'bi:settings';
const base: Settings = { sound: 0.8, music: 0.5, haptics: true, calm: false, text: 1, save: false, tips: true };
const read = (): Settings => {
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return base;
  }
};
export const settings = signal<Settings>(typeof localStorage === 'undefined' ? base : read());
export function setting<K extends keyof Settings>(k: K, v: Settings[K]) {
  settings.value = { ...settings.value, [k]: v };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings.value));
  } catch {
    // private windows may refuse to store anything: the setting then lasts for this visit
  }
}
export const calm = () => settings.value.calm || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
