/** Three places to save. Every place keeps two copies, so that a broken write never costs a career. */
import { pack, unpack } from '../sim/save';
import { live, mine } from '../sim/own';
import type { Game } from '../sim/types';
import { worth } from '../sim/wealth';
import type { Glyph } from '../data/glyphs';

export interface Meta {
  slot: number;
  copy: 0 | 1;
  name: string;
  face: number;
  week: number;
  worth: number;
  level: number;
  firms: number;
  brand: { color: number; glyph: Glyph } | null;
  at: number;
}
const DB = 'business-inc';
const STORE = 'saves';
let base: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  base ??= new Promise((ok) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
      r.onblocked = () => ok(null);
    } catch {
      ok(null);
    }
  });
  return base;
}
async function put(k: string, v: unknown): Promise<boolean> {
  const d = await db();
  if (d) {
    const done = await new Promise<boolean>((ok) => {
      try {
        const t = d.transaction(STORE, 'readwrite');
        t.objectStore(STORE).put(v, k);
        t.oncomplete = () => ok(true);
        t.onerror = () => ok(false);
        t.onabort = () => ok(false);
      } catch {
        ok(false);
      }
    });
    if (done) return true;
  }
  try {
    localStorage.setItem(`bi:${k}`, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
async function get<T>(k: string): Promise<T | null> {
  const d = await db();
  if (d) {
    const v = await new Promise<T | null>((ok) => {
      try {
        const r = d.transaction(STORE).objectStore(STORE).get(k);
        r.onsuccess = () => ok((r.result as T) ?? null);
        r.onerror = () => ok(null);
      } catch {
        ok(null);
      }
    });
    if (v) return v;
  }
  try {
    const s = localStorage.getItem(`bi:${k}`);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}
async function del(k: string) {
  const d = await db();
  if (d) d.transaction(STORE, 'readwrite').objectStore(STORE).delete(k);
  try {
    localStorage.removeItem(`bi:${k}`);
  } catch {
    // nothing to remove
  }
}
export function describe(g: Game, slot: number, copy: 0 | 1): Meta {
  const own = mine(g);
  const c = own.filter((x) => x.units.length).sort((a, b) => b.units.length - a.units.length)[0] ?? own[0] ?? null;
  return { slot, copy, name: g.you.name, face: g.you.face, week: g.week, worth: worth(g), level: g.you.level, firms: own.length, brand: c ? { color: c.color, glyph: c.glyph } : null, at: Date.now() };
}
export async function save(g: Game, slot: number): Promise<boolean> {
  const old = await get<Meta>(`meta${slot}`);
  const copy = old?.copy === 0 ? 1 : 0;
  if (!(await put(`${slot}:${copy}`, pack(g)))) return false;
  return put(`meta${slot}`, describe(g, slot, copy));
}
export async function metas(): Promise<(Meta | null)[]> {
  return Promise.all([1, 2, 3].map((s) => get<Meta>(`meta${s}`)));
}
export async function load(slot: number): Promise<Game | null> {
  const m = await get<Meta>(`meta${slot}`);
  const first = m?.copy ?? 0;
  for (const c of [first, 1 - first]) {
    const s = await get<string>(`${slot}:${c}`);
    const g = s ? unpack(s) : null;
    if (g && live(g).length) return g;
  }
  return null;
}
export async function wipe(slot: number) {
  await Promise.all([del(`meta${slot}`), del(`${slot}:0`), del(`${slot}:1`)]);
}
/** Ask the browser not to clear the saves when space runs low. */
export async function keep(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

// ---------- automatic saving ----------
let timer = 0;
let busy = false;
let again = false;
let source: () => { g: Game; slot: number } | null = () => null;
export const failed = { value: false };
export const watch = (f: typeof source) => {
  source = f;
};
export async function flush() {
  clearTimeout(timer);
  timer = 0;
  const s = source();
  if (!s) return;
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  failed.value = !(await save(s.g, s.slot));
  busy = false;
  if (again) {
    again = false;
    void flush();
  }
}
export function soon(ms = 1500) {
  if (!timer) timer = window.setTimeout(flush, ms);
}
