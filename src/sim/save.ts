/** Turning a game into text and back, with a checksum and upgrades from older versions. */
import { VERSION } from './make';
import type { Game } from './types';
import { startYear } from './year';

const hash = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
};
/** Each entry turns version n into n + 1. */
const UPGRADES: Record<number, (g: Game) => void> = {
  // the years are written down from now on, the current one from today
  1: (g) => {
    g.years = [];
    g.vow = null;
    g.vows = null;
    startYear(g);
  },
};

export function pack(g: Game): string {
  // long fractions only make saves bigger
  const t = JSON.stringify(g, (_, v) => (typeof v === 'number' && !Number.isInteger(v) ? Number(v.toPrecision(10)) : v));
  return `BI1.${hash(t)}.${t}`;
}
export function unpack(s: string): Game | null {
  const m = /^BI1\.([0-9a-z]+)\.([\s\S]+)$/.exec(s.trim());
  if (!m || hash(m[2]) !== m[1]) return null;
  try {
    const g = JSON.parse(m[2]) as Game;
    if (typeof g.v !== 'number' || g.v > VERSION || !g.you || !g.cos) return null;
    while (g.v < VERSION) {
      UPGRADES[g.v]?.(g);
      g.v++;
    }
    return g;
  } catch {
    return null;
  }
}
