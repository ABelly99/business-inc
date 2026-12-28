/** Seeded random numbers. The state lives in the game so that a save always continues the same way. */
export interface HasRng {
  rng: number;
}
export function rnd(g: HasRng): number {
  g.rng = (g.rng + 0x6d2b79f5) | 0;
  let t = g.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rr = (g: HasRng, a: number, b: number) => a + (b - a) * rnd(g);
export const ri = (g: HasRng, a: number, b: number) => Math.floor(rr(g, a, b + 1));
export const pick = <T>(g: HasRng, a: readonly T[]): T => a[Math.floor(rnd(g) * a.length)];
/** One of the list, with chances in proportion to the weights. `x` is a random number from 0 to 1. */
export function byWeight<T>(x: number, a: readonly T[], w: (q: T) => number): T {
  let left = x * a.reduce((t, q) => t + w(q), 0);
  for (const q of a) {
    left -= w(q);
    if (left <= 0) return q;
  }
  return a[a.length - 1];
}
export const chance = (g: HasRng, p: number) => rnd(g) < p;
export const gauss = (g: HasRng) => Math.sqrt(-2 * Math.log(1 - rnd(g))) * Math.cos(6.283185 * rnd(g));
export function shuffle<T>(g: HasRng, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(g) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const round = (v: number, s = 1) => Math.round(v / s) * s;
