import type { Env } from './renderer';

type RGB = [number, number, number];
interface Key {
  t: number;
  sun: RGB;
  sunCol: RGB;
  sky: RGB;
  side: RGB;
  gnd: RGB;
  night: number;
  waterA: RGB;
  waterB: RGB;
}

const K = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

/** Light through the day. t runs 0..1 from midnight to midnight. */
const KEYS: Key[] = [
  { t: 0.0, sun: [-0.45, 0.8, 0.42], sunCol: K([0.42, 0.55, 1], 0.2), sky: [0.25, 0.29, 0.5], side: [0.21, 0.24, 0.43], gnd: [0.12, 0.13, 0.22], night: 1, waterA: [0.05, 0.1, 0.22], waterB: [0.09, 0.17, 0.33] },
  { t: 0.21, sun: [-0.6, 0.6, 0.45], sunCol: K([0.5, 0.55, 1], 0.2), sky: [0.31, 0.34, 0.55], side: [0.27, 0.3, 0.5], gnd: [0.16, 0.16, 0.26], night: 1, waterA: [0.07, 0.14, 0.28], waterB: [0.13, 0.22, 0.4] },
  { t: 0.27, sun: [-0.86, 0.32, 0.42], sunCol: K([1, 0.6, 0.42], 0.72), sky: [0.62, 0.58, 0.7], side: [0.52, 0.5, 0.66], gnd: [0.34, 0.3, 0.36], night: 0.42, waterA: [0.2, 0.42, 0.56], waterB: [0.62, 0.6, 0.66] },
  { t: 0.34, sun: [-0.62, 0.6, 0.55], sunCol: K([1, 0.88, 0.7], 0.64), sky: [0.67, 0.7, 0.78], side: [0.6, 0.63, 0.73], gnd: [0.42, 0.42, 0.46], night: 0, waterA: [0.1, 0.5, 0.64], waterB: [0.3, 0.72, 0.8] },
  { t: 0.5, sun: [-0.38, 0.72, 0.6], sunCol: K([1, 0.96, 0.88], 0.56), sky: [0.7, 0.73, 0.78], side: [0.65, 0.68, 0.76], gnd: [0.46, 0.46, 0.5], night: 0, waterA: [0.07, 0.52, 0.66], waterB: [0.26, 0.74, 0.82] },
  { t: 0.67, sun: [-0.24, 0.7, 0.62], sunCol: K([1, 0.93, 0.8], 0.6), sky: [0.69, 0.7, 0.75], side: [0.63, 0.65, 0.73], gnd: [0.45, 0.44, 0.47], night: 0, waterA: [0.08, 0.5, 0.62], waterB: [0.28, 0.72, 0.78] },
  { t: 0.755, sun: [0.42, 0.42, 0.5], sunCol: K([1, 0.64, 0.36], 0.78), sky: [0.66, 0.58, 0.62], side: [0.55, 0.51, 0.62], gnd: [0.38, 0.32, 0.34], night: 0.16, waterA: [0.16, 0.38, 0.52], waterB: [0.72, 0.56, 0.5] },
  { t: 0.81, sun: [0.66, 0.26, 0.4], sunCol: K([1, 0.42, 0.36], 0.4), sky: [0.44, 0.4, 0.6], side: [0.38, 0.35, 0.55], gnd: [0.24, 0.2, 0.3], night: 0.72, waterA: [0.12, 0.2, 0.38], waterB: [0.42, 0.32, 0.46] },
  { t: 0.88, sun: [-0.45, 0.8, 0.42], sunCol: K([0.42, 0.55, 1], 0.2), sky: [0.27, 0.3, 0.52], side: [0.22, 0.25, 0.45], gnd: [0.12, 0.13, 0.22], night: 1, waterA: [0.05, 0.1, 0.22], waterB: [0.09, 0.17, 0.33] },
  { t: 1.0, sun: [-0.45, 0.8, 0.42], sunCol: K([0.42, 0.55, 1], 0.2), sky: [0.25, 0.29, 0.5], side: [0.21, 0.24, 0.43], gnd: [0.12, 0.13, 0.22], night: 1, waterA: [0.05, 0.1, 0.22], waterB: [0.09, 0.17, 0.33] },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const l3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Foliage and grass by week of the year (0..52). */
const SEASONS: { w: number; ga: RGB; gb: RGB; la: RGB; lb: RGB }[] = [
  { w: 0, ga: [0.6, 0.62, 0.45], gb: [0.55, 0.58, 0.42], la: [0.52, 0.45, 0.38], lb: [0.44, 0.4, 0.36] },
  { w: 10, ga: [0.62, 0.72, 0.42], gb: [0.55, 0.67, 0.38], la: [0.62, 0.66, 0.4], lb: [0.55, 0.58, 0.36] },
  { w: 15, ga: [0.62, 0.82, 0.38], gb: [0.55, 0.76, 0.35], la: [0.55, 0.76, 0.34], lb: [0.95, 0.68, 0.74] },
  { w: 20, ga: [0.6, 0.82, 0.36], gb: [0.52, 0.75, 0.33], la: [0.42, 0.68, 0.3], lb: [0.5, 0.74, 0.34] },
  { w: 28, ga: [0.6, 0.79, 0.35], gb: [0.52, 0.72, 0.32], la: [0.32, 0.58, 0.28], lb: [0.42, 0.66, 0.3] },
  { w: 37, ga: [0.62, 0.76, 0.36], gb: [0.55, 0.69, 0.33], la: [0.42, 0.58, 0.27], lb: [0.62, 0.64, 0.28] },
  { w: 42, ga: [0.66, 0.72, 0.36], gb: [0.58, 0.65, 0.33], la: [0.92, 0.58, 0.2], lb: [0.8, 0.32, 0.18] },
  { w: 46, ga: [0.64, 0.66, 0.4], gb: [0.58, 0.61, 0.38], la: [0.7, 0.44, 0.22], lb: [0.56, 0.38, 0.26] },
  { w: 52, ga: [0.6, 0.62, 0.45], gb: [0.55, 0.58, 0.42], la: [0.52, 0.45, 0.38], lb: [0.44, 0.4, 0.36] },
];

export interface EnvInput {
  /** 0..1 time of day */
  t: number;
  /** 0..52 week of the year */
  week: number;
  snow?: number;
  wet?: number;
  cloud?: number;
}

export function makeEnv(i: EnvInput): Env {
  const t = ((i.t % 1) + 1) % 1;
  let k = 0;
  while (k < KEYS.length - 2 && KEYS[k + 1].t < t) k++;
  const a = KEYS[k];
  const b = KEYS[k + 1];
  const f = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
  let s = l3(a.sun, b.sun, f);
  const len = Math.hypot(...s) || 1;
  s = [s[0] / len, s[1] / len, s[2] / len];
  const w = ((i.week % 52) + 52) % 52;
  let q = 0;
  while (q < SEASONS.length - 2 && SEASONS[q + 1].w <= w) q++;
  const A = SEASONS[q];
  const B = SEASONS[q + 1];
  const g = (w - A.w) / (B.w - A.w);
  const wet = i.wet ?? 0;
  const dim = 1 - wet * 0.45;
  const water = l3(a.waterA, b.waterA, f);
  const sunCol = K(l3(a.sunCol, b.sunCol, f), dim);
  return {
    sun: s,
    sunCol,
    sky: l3(a.sky, b.sky, f),
    side: l3(a.side, b.side, f),
    gnd: l3(a.gnd, b.gnd, f),
    night: Math.min(1, lerp(a.night, b.night, f) + wet * 0.18),
    waterA: water,
    waterB: l3(a.waterB, b.waterB, f),
    grassA: l3(A.ga, B.ga, g),
    grassB: l3(A.gb, B.gb, g),
    leafA: l3(A.la, B.la, g),
    leafB: l3(A.lb, B.lb, g),
    snow: i.snow ?? 0,
    wet,
    cloud: i.cloud ?? 0.16,
    clear: [water[0], water[1], water[2], 1],
  };
}

/** Even, warm studio light for interiors and icon renders. */
export function indoorEnv(night = 0, clear: [number, number, number, number] = [0, 0, 0, 0]): Env {
  const e = makeEnv({ t: 0.5, week: 26, cloud: 0 });
  e.sun = [-0.38, 0.82, 0.43];
  const l = Math.hypot(...e.sun);
  e.sun = [e.sun[0] / l, e.sun[1] / l, e.sun[2] / l];
  // in the evening the lamps take over, so the room turns warmer instead of darker
  e.sunCol = [0.42 - 0.1 * night, 0.4 - 0.17 * night, 0.36 - 0.24 * night];
  e.sky = [0.76 + 0.03 * night, 0.76 - 0.07 * night, 0.76 - 0.18 * night];
  e.side = [0.71 + 0.04 * night, 0.7 - 0.05 * night, 0.72 - 0.17 * night];
  e.gnd = [0.5, 0.48, 0.48];
  e.night = night;
  e.clear = clear;
  return e;
}
