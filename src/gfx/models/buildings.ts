import { type Mat, type MeshBuilder, mat, mixColor, PAT, type P2, shade } from '../mesh';

export type Rng = () => number;
/** Small fast seeded generator, used so that the city looks the same on every load. */
export function rngFrom(seed: number): Rng {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <T>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length)];
export const rr = (r: Rng, a: number, b: number) => a + (b - a) * r();
export const ri = (r: Rng, a: number, b: number) => Math.floor(rr(r, a, b + 1));

/** Floor height and street-level height in world units. */
export const FL = 3.5;
export const GF = 4.6;

export const BRICK = [0xa65243, 0xb5654c, 0x97473a, 0xbd7a5c, 0x8a5243, 0xb07a63, 0xc48a6a];
export const BROWN = [0x86604d, 0x96705a, 0x7a5547, 0xa37b60, 0x6d5046];
export const LIME = [0xe3d8c0, 0xd9ccb0, 0xeae2d0, 0xd4c8b4, 0xdfd0ae, 0xcdbfa6];
export const CONC = [0xc6c2ba, 0xb7b3ad, 0xd2cdc4, 0xaaa8a6, 0xbfc4c6];
export const WARM = [0xd8b48e, 0xcda37c, 0xe0c29c, 0xc7a58a];
export const DARKS = [0x4a4441, 0x3c3e44, 0x5a4c44, 0x474d55];
export const GLASSES: [number, number][] = [
  [0x3d6f92, 0x9fbccc],
  [0x4c8399, 0xb7ccd2],
  [0x2f5570, 0x7e9bb0],
  [0x6f9fb0, 0xd5e0e2],
  [0x3e7f80, 0xa7c9c5],
  [0x34485c, 0x8397a8],
  [0x7fa6b5, 0xe3eaea],
];
const PANES = [0x46586a, 0x55697a, 0x3a4856, 0x5d7480, 0x4d5f66];
const ROOFS = [0xd9d6cf, 0xcfcac1, 0xc3bfb8, 0xe2dfd8, 0xb9b1a6, 0xbfc3c4];

type B = MeshBuilder;

const win = (c: number, r: Rng, o: Partial<Mat> = {}): Mat =>
  mat(c, { pat: PAT.WIN, c2: pick(r, PANES), cw: 2.6, ch: FL, fx: 0.5, fy: 0.56, seed: ri(r, 0, 255), lit: 0.42, ...o });

/** Walls only: front (+z), right (+x) and left (-x). The back never faces the camera or the sun. */
export function walls(b: B, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, m: Mat, m2: Mat = m) {
  b.box(x0, y0, z0, x1, y1, z1, m, { skip: 'tL', right: m2 });
}

/** Flat roof with a raised rim. */
export function flatRoof(b: B, x0: number, z0: number, x1: number, z1: number, y: number, rim: Mat, roof: Mat, h = 0.7, t = 0.45) {
  walls(b, x0, z0, x1, z1, y, y + h, rim);
  const q = y + h;
  b.quad([x0, q, z1], [x1, q, z1], [x1 - t, q, z1 - t], [x0 + t, q, z1 - t], rim);
  b.quad([x1, q, z1], [x1, q, z0], [x1 - t, q, z0 + t], [x1 - t, q, z1 - t], rim);
  b.quad([x1, q, z0], [x0, q, z0], [x0 + t, q, z0 + t], [x1 - t, q, z0 + t], rim);
  b.quad([x0, q, z0], [x0, q, z1], [x0 + t, q, z1 - t], [x0 + t, q, z0 + t], rim);
  const inn = { ...rim, c: shade(rim.c, 0.9) };
  b.quad([x0 + t, y, z0 + t], [x1 - t, y, z0 + t], [x1 - t, q, z0 + t], [x0 + t, q, z0 + t], inn);
  b.quad([x0 + t, y, z1 - t], [x0 + t, y, z0 + t], [x0 + t, q, z0 + t], [x0 + t, q, z1 - t], inn);
  b.quad([x0 + t, y, z1 - t], [x1 - t, y, z1 - t], [x1 - t, y, z0 + t], [x0 + t, y, z0 + t], roof);
}

/** Projecting band around the building. */
export function band(b: B, x0: number, z0: number, x1: number, z1: number, y: number, h: number, out: number, m: Mat) {
  b.box(x0 - out, y, z0, x1 + out, y + h, z1 + out, m, { skip: 'L', bottom: false });
}

export function hvac(b: B, x: number, y: number, z: number, s = 1, c = 0xdfe2e2) {
  const m = mat(c);
  b.cbox(x, y, z, 2.6 * s, 1.35 * s, 2 * s, m, { skip: 'L' });
  b.disc(x, y + 1.36 * s, z, 0.78 * s, 9, mat(0x9aa0a3, { pat: PAT.FAN, cw: 0.78 * s, c2: 0x4b5156 }));
}
export function waterTower(b: B, x: number, y: number, z: number, s = 1) {
  const leg = mat(0x5b5450);
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cbox(x + i * s, y, z + j * s, 0.22 * s, 2.6 * s, 0.22 * s, leg, { skip: 'tL' });
  b.cbox(x, y + 1.2 * s, z, 2.2 * s, 0.14 * s, 2.2 * s, leg);
  const wood = mat(0x9b7455, { pat: PAT.CORRUGATED, cw: 0.34 * s });
  b.cyl(x, z, 1.55 * s, y + 2.6 * s, y + 5.6 * s, 12, wood, null, 1.5 * s);
  b.lathe(x, z, [[1.72 * s, y + 5.55 * s], [0.001, y + 6.9 * s]], 12, mat(0x6f5a4c));
}
function stairHead(b: B, x: number, y: number, z: number, c: number) {
  b.cbox(x, y, z, 3, 2.5, 3.4, mat(c), { top: mat(shade(c, 1.15)), skip: 'L' });
  b.box(x - 0.55, y, z + 1.7, x + 0.45, y + 2, z + 1.74, mat(0x5d666c), { skip: 'tbLR' });
}
function solar(b: B, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const X = x + i * 2.3;
    b.quad([X, y + 0.3, z + 1.2], [X + 2, y + 0.3, z + 1.2], [X + 2, y + 1.25, z - 0.6], [X, y + 1.25, z - 0.6], mat(0x2f4a6b, { pat: PAT.CURTAIN, c2: 0xb8c6d2, cw: 1, ch: 0.9, fx: 0.06, fy: 0.08 }));
    b.tri([X + 2, y + 0.3, z + 1.2], [X + 2, y + 0.3, z - 0.6], [X + 2, y + 1.25, z - 0.6], mat(0xb6bcc0));
  }
}
function garden(b: B, x0: number, z0: number, x1: number, z1: number, y: number, r: Rng) {
  b.box(x0, y, z0, x1, y + 0.35, z1, mat(0x9a7a5c), { top: mat(0x8db45c), skip: 'L' });
  const n = Math.max(2, Math.floor((x1 - x0) * (z1 - z0) * 0.12));
  for (let i = 0; i < n; i++) {
    const g = pick(r, [0x5d8f45, 0x6fa14e, 0x4d7d42, 0x88ad55]);
    b.blob(rr(r, x0 + 0.7, x1 - 0.7), y + 0.75, rr(r, z0 + 0.7, z1 - 0.7), 0.75, 0.7, 0.75, 6, 4, mat(g));
  }
}
/** Patch of wild grass and shrubs. */
export function garden2(b: B, x0: number, z0: number, x1: number, z1: number, y: number) {
  const r = rngFrom(Math.round(x0 * 7 + z0));
  b.box(x0, y, z0, x1, y + 0.1, z1, mat(0x9ab35a), { skip: 'L' });
  for (let i = 0; i < 9; i++) b.blob(rr(r, x0, x1), y + 0.4, rr(r, z0, z1), 0.7, 0.5, 0.7, 5, 3, mat(pick(r, [0x7fa04a, 0x8fae52, 0x6f9443])));
}
/** Scatter equipment over a flat roof. */
export function roofStuff(b: B, x0: number, z0: number, x1: number, z1: number, y: number, r: Rng, o: { tower?: number; green?: number; tone?: number } = {}) {
  const w = x1 - x0;
  const d = z1 - z0;
  if (w < 5 || d < 5) return;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const t = r();
  if (r() < (o.tower ?? 0.3) && w > 8 && d > 8) waterTower(b, x0 + w * rr(r, 0.24, 0.36), y, z0 + d * rr(r, 0.26, 0.4), rr(r, 0.85, 1.1));
  else if (r() < (o.green ?? 0.12) && w > 9) {
    garden(b, x0 + 1.4, z0 + 1.4, cx, z1 - 1.4, y, r);
  } else if (t > 0.86 && w > 10) solar(b, x0 + 1.6, y, z0 + d * 0.35, Math.floor((w * 0.55) / 2.3));
  if (r() < 0.65) stairHead(b, x0 + w * rr(r, 0.62, 0.74), y, z0 + d * rr(r, 0.2, 0.34), o.tone ?? 0xc9c4bc);
  const n = ri(r, 1, w * d > 240 ? 4 : 2);
  for (let i = 0; i < n; i++) hvac(b, x0 + w * rr(r, 0.2, 0.8), y, z0 + d * rr(r, 0.58, 0.82), rr(r, 0.8, 1.15));
  if (r() < 0.4) b.cyl(cx + rr(r, -2, 2), cz, 0.28, y, y + 1.5, 6, mat(0xb9bdbf));
}

/** Street-level shopfront band plus a few awnings. */
export function shopBase(b: B, x0: number, z0: number, x1: number, z1: number, c: number, r: Rng, h = GF, awn = 0.5) {
  const m = mat(c, { pat: PAT.SHOP, cw: 5.4, ch: h, c2: 0x5f7a86, seed: ri(r, 0, 255) });
  walls(b, x0, z0, x1, z1, 0, h, m, { ...m, seed: ri(r, 0, 255) });
  const cols = [0xb8463c, 0x2f6b58, 0xd9a13b, 0x35557c, 0xe5e0d2, 0x7c3f4d, 0x5f8f92];
  const n = Math.max(1, Math.round((x1 - x0) / 5.4));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) if (r() < awn) awning(b, x0 + i * w + 0.35, z1, x0 + (i + 1) * w - 0.35, h * 0.62, pick(r, cols), 'z', r() < 0.5);
  const n2 = Math.max(1, Math.round((z1 - z0) / 5.4));
  const w2 = (z1 - z0) / n2;
  for (let i = 0; i < n2; i++) if (r() < awn) awning(b, z0 + i * w2 + 0.35, x1, z0 + (i + 1) * w2 - 0.35, h * 0.62, pick(r, cols), 'x', r() < 0.5);
}
/** Sloped fabric awning on a +z wall (a..c along x) or a +x wall (a..c along z). */
export function awning(b: B, a: number, wall: number, c: number, y: number, col: number, face: 'z' | 'x', striped = false, out = 1.3) {
  const m: Mat = striped ? mat(col, { pat: PAT.STRIPES, c2: 0xf4f1e8, cw: 0.9 }) : mat(col);
  const s = mat(shade(col, 0.86));
  const drop = 0.85;
  if (face === 'z') {
    b.quad([a, y - 0.05, wall + out], [c, y - 0.05, wall + out], [c, y + drop, wall + 0.02], [a, y + drop, wall + 0.02], m);
    b.quad([a, y - 0.42, wall + out], [c, y - 0.42, wall + out], [c, y - 0.05, wall + out], [a, y - 0.05, wall + out], m);
    b.tri([c, y - 0.05, wall + out], [c, y - 0.05, wall], [c, y + drop, wall], s);
  } else {
    b.quad([wall + out, y - 0.05, c], [wall + out, y - 0.05, a], [wall + 0.02, y + drop, a], [wall + 0.02, y + drop, c], m);
    b.quad([wall + out, y - 0.42, c], [wall + out, y - 0.42, a], [wall + out, y - 0.05, a], [wall + out, y - 0.05, c], m);
    b.tri([wall, y - 0.05, c], [wall + out, y - 0.05, c], [wall, y + drop, c], s);
  }
}

/** Iron fire escape on a +z or +x wall. */
function fireEscape(b: B, a: number, wall: number, y0: number, floors: number, face: 'z' | 'x', c = 0x3b3a3c) {
  const m = mat(c);
  const P = (u: number, y: number, o: number): [number, number, number] => (face === 'z' ? [a + u, y, wall + o] : [wall + o, y, a - u]);
  for (let i = 0; i < floors; i++) {
    const y = y0 + i * FL + 0.35;
    b.quad(P(0, y, 1.15), P(4, y, 1.15), P(4, y, 0.02), P(0, y, 0.02), mat(0x55565a, { pat: PAT.CORRUGATED, cw: 0.5 }));
    b.quad(P(0, y - 0.12, 1.15), P(4, y - 0.12, 1.15), P(4, y, 1.15), P(0, y, 1.15), m);
    b.quad(P(0, y + 0.82, 1.15), P(4, y + 0.82, 1.15), P(4, y + 0.93, 1.15), P(0, y + 0.93, 1.15), m);
    for (let k = 0; k <= 4; k++) b.quad(P(k * 0.985, y, 1.15), P(k * 0.985 + 0.07, y, 1.15), P(k * 0.985 + 0.07, y + 0.85, 1.15), P(k * 0.985, y + 0.85, 1.15), m);
    b.quad(P(4, y - 0.1, 1.15), P(4, y - 0.1, 0), P(4, y + 0.9, 0), P(4, y + 0.9, 1.15), mat(c, { pat: PAT.STRIPES, cw: 0.32, c2: 0x8a7f76 }));
    if (i < floors - 1) {
      const s = i % 2 ? 1 : 0;
      const u0 = s ? 3.4 : 0.6;
      const u1 = s ? 1.2 : 2.8;
      b.quad2(P(u0, y, 0.8), P(u0 + 0.5, y, 0.8), P(u1 + 0.5, y + FL, 0.8), P(u1, y + FL, 0.8), m);
    }
  }
}

function stoop(b: B, x: number, z: number, c: number) {
  const m = mat(shade(c, 1.08));
  for (let i = 0; i < 4; i++) b.box(x - 0.95, 0, z, x + 0.95, 1.5 - i * 0.37, z + 0.5 + i * 0.5, m, { skip: 'LR' });
  b.box(x + 0.95, 0, z, x + 1.13, 2.1, z + 0.4, m, { skip: 'L' });
  b.box(x + 0.95, 0, z + 1.7, x + 1.13, 1.1, z + 2.05, m, { skip: 'L' });
}

/** Row of brownstones along the +z or whole block; each house differs a little. */
export function brownstones(b: B, x0: number, z0: number, x1: number, z1: number, r: Rng) {
  const n = Math.max(1, Math.round((x1 - x0) / 7));
  const w = (x1 - x0) / n;
  const base = pick(r, [BROWN, BRICK, LIME]);
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    const c = pick(r, r() < 0.7 ? base : BROWN);
    const f = ri(r, 3, 4);
    const h = f * FL + 1.6;
    const m = win(c, r, { cw: w / 3, fx: 0.46, fy: 0.62, lit: 0.55 });
    walls(b, a, z0, a + w, z1 - 1.6, 0, h, m, { ...m, cw: 3.4, fx: 0.36 });
    // projecting bay
    if (r() < 0.6) {
      const bx = a + (i % 2 ? w * 0.48 : w * 0.06);
      b.box(bx, 0, z1 - 1.7, bx + w * 0.46, h - FL - 0.4, z1 - 0.55, win(c, r, { cw: 1.55, fx: 0.62, fy: 0.62, lit: 0.55 }), { skip: 'L', top: mat(shade(c, 0.8)) });
    }
    const cor = mat(r() < 0.5 ? shade(c, 0.7) : 0x4d4a48);
    b.box(a, h, z0, a + w - 0.05, h + 0.75, z1 - 1.05, cor, { skip: 'L', top: mat(pick(r, ROOFS)) });
    if (r() < 0.5) b.cbox(a + w * 0.7, h + 0.75, z0 + (z1 - z0) * 0.4, 1, 1.5, 1.3, mat(shade(c, 0.9)));
    if (r() < 0.35) stairHead(b, a + w * 0.45, h + 0.75, z0 + (z1 - z0) * 0.35, 0xbdb7ae);
    else if (r() < 0.3) garden(b, a + 1, z0 + 2, a + w - 1, z0 + (z1 - z0) * 0.55, h + 0.75, r);
    stoop(b, a + w * (i % 2 ? 0.24 : 0.76), z1 - 1.6, c);
    b.box(a + w * (i % 2 ? 0.24 : 0.76) - 0.55, 1.5, z1 - 1.62, a + w * (i % 2 ? 0.24 : 0.76) + 0.55, 4, z1 - 1.52, mat(pick(r, [0x3a2f2b, 0x2f4a44, 0x7c2f2f, 0x2c3a50])), { skip: 'tbLR' });
  }
}

/** Five- or six-storey walk-up with shops and fire escapes. */
export function walkup(b: B, x0: number, z0: number, x1: number, z1: number, f: number, r: Rng) {
  const c = pick(r, r() < 0.72 ? BRICK : r() < 0.5 ? WARM : LIME);
  const h = GF + (f - 1) * FL;
  shopBase(b, x0, z0, x1, z1, shade(c, 0.82), r);
  const arch = r() < 0.3;
  const m = win(c, r, { cw: rr(r, 2.3, 2.9), fx: 0.44, fy: 0.56, pat: arch ? PAT.ARCH : PAT.WIN, lit: 0.5 });
  walls(b, x0, z0, x1, z1, GF, h, m);
  const trim = r() < 0.6 ? 0xd9cfba : shade(c, 0.68);
  band(b, x0, z0, x1, z1, GF - 0.2, 0.4, 0.14, mat(trim));
  flatRoof(b, x0, z0, x1, z1, h, mat(trim), mat(pick(r, ROOFS), { pat: PAT.ROOF, cw: 3.5 }), 0.9);
  band(b, x0, z0, x1, z1, h - 0.15, 0.55, 0.5, mat(trim));
  if (r() < 0.6) fireEscape(b, x0 + (x1 - x0) * 0.5 - 2, z1, GF, f - 1, 'z');
  if (r() < 0.45 && z1 - z0 > 10) fireEscape(b, (z0 + z1) / 2 + 2, x1, GF, f - 1, 'x');
  roofStuff(b, x0 + 0.6, z0 + 0.6, x1 - 0.6, z1 - 0.6, h, r, { tower: 0.32 });
}

/** Prewar apartment house with a stepped top. */
export function prewar(b: B, x0: number, z0: number, x1: number, z1: number, f: number, r: Rng) {
  const c = pick(r, r() < 0.5 ? LIME : r() < 0.6 ? BRICK : WARM);
  const st = r() < 0.55 ? 0xe4dac6 : shade(c, 1.2);
  const h = GF + (f - 1) * FL;
  const m = win(c, r, { cw: 2.7, fx: 0.46, fy: 0.56, lit: 0.5 });
  const bh = GF + FL;
  walls(b, x0, z0, x1, z1, 0, bh, mat(st, { pat: PAT.ARCH, c2: 0x4c5c66, cw: 3.6, ch: bh, fx: 0.52, fy: 0.72, seed: 3, lit: 0.8 }));
  band(b, x0, z0, x1, z1, bh - 0.2, 0.5, 0.25, mat(st));
  const step = f > 8 ? 2 : 0;
  const h1 = h - step * FL;
  walls(b, x0, z0, x1, z1, bh, h1, m);
  const roof = mat(pick(r, ROOFS), { pat: PAT.ROOF, cw: 3 });
  flatRoof(b, x0, z0, x1, z1, h1, mat(st), roof, 0.9);
  band(b, x0, z0, x1, z1, h1 - 0.3, 0.6, 0.35, mat(st));
  let X0 = x0;
  let Z0 = z0;
  let X1 = x1;
  let Z1 = z1;
  if (step) {
    X0 += 2.4;
    Z0 += 1;
    X1 -= 2.4;
    Z1 -= 2.4;
    walls(b, X0, Z0, X1, Z1, h1, h, m);
    flatRoof(b, X0, Z0, X1, Z1, h, mat(st), roof, 0.8);
  }
  // canopy over the entrance
  const cx = (x0 + x1) / 2;
  b.box(cx - 1.1, 2.7, z1, cx + 1.1, 3.05, z1 + 2.4, mat(pick(r, [0x2f5846, 0x7c2f38, 0x2e4362])), { skip: 'L' });
  roofStuff(b, X0 + 0.6, Z0 + 0.6, X1 - 0.6, Z1 - 0.6, h, r, { tower: 0.75, tone: shade(c, 1.05) });
}

/** SoHo loft with tall cast-iron windows. */
export function loft(b: B, x0: number, z0: number, x1: number, z1: number, f: number, r: Rng) {
  const c = pick(r, [0xe6e0d2, 0xcfd3cd, 0xb7a68f, 0xa65f4c, 0xd8c4a6, 0x8fa19b]);
  const h = GF + (f - 1) * 4;
  shopBase(b, x0, z0, x1, z1, shade(c, 0.92), r, GF, 0.25);
  const m = win(c, r, { pat: r() < 0.5 ? PAT.ARCH : PAT.WIN, cw: 2.5, ch: 4, fx: 0.68, fy: 0.72, lit: 0.4 });
  walls(b, x0, z0, x1, z1, GF, h, m);
  for (let i = 1; i < f; i++) band(b, x0, z0, x1, z1, GF + (i - 1) * 4 - 0.12, 0.24, 0.16, mat(shade(c, 1.08)));
  flatRoof(b, x0, z0, x1, z1, h, mat(shade(c, 1.05)), mat(pick(r, ROOFS), { pat: PAT.ROOF, cw: 3 }), 1.1);
  band(b, x0, z0, x1, z1, h - 0.1, 0.7, 0.6, mat(shade(c, 1.06)));
  if (r() < 0.4) fireEscape(b, x0 + 1.4, z1, GF, f - 1, 'z');
  roofStuff(b, x0 + 0.6, z0 + 0.6, x1 - 0.6, z1 - 0.6, h, r, { tower: 0.7, green: 0.2 });
}

/** Post-war office slab with ribbon windows. */
export function slab(b: B, x0: number, z0: number, x1: number, z1: number, f: number, r: Rng) {
  const c = pick(r, [...CONC, ...DARKS, 0xe9e6df, 0xc8b79c]);
  const g = pick(r, [0x3e5566, 0x4d6b7c, 0x2e3d49, 0x587784]);
  const h = GF * 1.4 + (f - 1) * FL;
  const base = GF * 1.4;
  walls(b, x0 + 0.8, z0, x1 - 0.8, z1 - 0.8, 0, base, mat(0x90a4ad, { pat: PAT.CURTAIN, c2: shade(c, 0.9), cw: 2.4, ch: base, fx: 0.12, fy: 0.08, lit: 0.95 }));
  const t = r();
  const m =
    t < 0.4
      ? mat(c, { pat: PAT.RIBBON, c2: g, cw: 1.8, ch: FL, fy: 0.55, seed: ri(r, 0, 255), lit: 0.55 })
      : t < 0.75
        ? mat(c, { pat: PAT.PIERS, c2: g, cw: 1.9, ch: FL, fx: 0.62, fy: 0.66, seed: ri(r, 0, 255), lit: 0.55 })
        : mat(c, { pat: PAT.WIN, c2: g, cw: 1.9, ch: FL, fx: 0.6, fy: 0.56, seed: ri(r, 0, 255), lit: 0.55 });
  walls(b, x0, z0, x1, z1, base, h, m);
  b.quad([x0, base, z0], [x1, base, z0], [x1, base, z1], [x0, base, z1], mat(shade(c, 0.8)));
  flatRoof(b, x0, z0, x1, z1, h, mat(c), mat(pick(r, ROOFS), { pat: PAT.ROOF, cw: 3 }), 1.4, 0.5);
  const w = x1 - x0;
  const d = z1 - z0;
  const ph = rr(r, 3, 4.5);
  b.box(x0 + w * 0.22, h, z0 + d * 0.16, x1 - w * 0.24, h + ph, z1 - d * 0.36, mat(shade(c, 0.92), { pat: PAT.CORRUGATED, cw: 0.7 }), { top: mat(shade(c, 1.1)), skip: 'L' });
  hvac(b, x0 + w * 0.3, h, z1 - d * 0.16, 1.2);
  hvac(b, x0 + w * 0.62, h, z1 - d * 0.16, 1.2);
  if (r() < 0.35) mast(b, x0 + w * 0.5, h + ph, z0 + d * 0.35, rr(r, 8, 15));
}
export function mast(b: B, x: number, y: number, z: number, h: number) {
  b.cyl(x, z, 0.32, y, y + h, 5, mat(0xd8d9d8), null, 0.08);
  b.cbox(x, y + h * 0.45, z, 1.2, 0.18, 0.18, mat(0xd8d9d8));
  b.blob(x, y + h, z, 0.28, 0.28, 0.28, 5, 3, mat(0xff4a3a, { em: 1 }));
}

/** Modern glass tower, one or two volumes. */
export function glassTower(b: B, x0: number, z0: number, x1: number, z1: number, f: number, r: Rng) {
  const [g, l] = pick(r, GLASSES);
  const h = GF * 1.5 + (f - 1) * FL;
  const m = mat(g, { pat: PAT.CURTAIN, c2: l, cw: rr(r, 1.7, 2.5), ch: FL, fx: 0.09, fy: 0.12, seed: ri(r, 0, 255), lit: 0.6 });
  const w = x1 - x0;
  const d = z1 - z0;
  const k = r();
  const roof = mat(0xc3c9cb, { pat: PAT.ROOF, cw: 3 });
  if (k < 0.36) {
    // slim shaft over a podium
    const ph = GF + FL * ri(r, 2, 3);
    walls(b, x0, z0, x1, z1, 0, ph, mat(shade(g, 1.12), { pat: PAT.CURTAIN, c2: 0xe8e8e4, cw: 3, ch: ph / 3, fx: 0.08, fy: 0.12, seed: 4, lit: 0.9 }));
    flatRoof(b, x0, z0, x1, z1, ph, mat(0xdfe1df), roof, 0.6);
    const i = Math.min(w, d) * 0.14;
    walls(b, x0 + i, z0 + i * 0.5, x1 - i, z1 - i * 1.4, ph, h, m);
    flatRoof(b, x0 + i, z0 + i * 0.5, x1 - i, z1 - i * 1.4, h, mat(l), roof, 2.2, 0.4);
    roofStuff(b, x0 + i + 1, z0 + i, x1 - i - 1, z1 - i * 1.6, h, r, { tower: 0, green: 0.3 });
    if (z1 - z0 > 14) garden(b, x0 + 1, z1 - i * 1.25, x1 - 1, z1 - 0.9, ph, r);
  } else if (k < 0.68) {
    // two interlocking volumes
    const s = x0 + w * rr(r, 0.42, 0.58);
    const h2 = h * rr(r, 0.68, 0.86);
    walls(b, x0, z0, s, z1 - 1.2, 0, h, m);
    flatRoof(b, x0, z0, s, z1 - 1.2, h, mat(l), roof, 1.8, 0.4);
    const m2 = { ...m, c: shade(g, 0.86), seed: ri(r, 0, 255) };
    walls(b, s, z0 + 1, x1, z1, 0, h2, m2);
    flatRoof(b, s, z0 + 1, x1, z1, h2, mat(l), roof, 1.4, 0.4);
    if (x1 - s > 6) hvac(b, (s + x1) / 2, h2, z0 + d * 0.5, 1.2);
    hvac(b, (s + x0) / 2, h, z0 + d * 0.5, 1.2);
  } else {
    // chamfered prism
    const i = Math.min(w, d) * 0.2;
    const pts: P2[] = [[x0, z0], [x1, z0], [x1, z1 - i], [x1 - i, z1], [x0 + i * 0.6, z1], [x0, z1 - i * 0.6]];
    b.extrude(pts, 0, h, m, { top: roof });
    const q: P2[] = pts.map(([x, z]) => [x + (x0 + w / 2 - x) * 0.05, z + (z0 + d / 2 - z) * 0.05]);
    b.extrude(q, h, h + 2.2, mat(l, { pat: PAT.CORRUGATED, cw: 0.8 }), { top: roof });
    hvac(b, x0 + w * 0.5, h + 2.2, z0 + d * 0.45, 1.3);
    if (r() < 0.5) mast(b, x0 + w * 0.4, h + 2.2, z0 + d * 0.4, rr(r, 9, 16));
  }
  // lobby entrance
  b.box(x0 + w * 0.36, 0, z1 - 0.2, x0 + w * 0.64, 3.4, z1 + 0.9, mat(0xf0efe9), { left: mat(0x9fb6bf, { pat: PAT.CURTAIN, c2: 0xf0efe9, cw: 1.6, ch: 3.4, fx: 0.1, fy: 0.1, lit: 1 }), skip: 'L' });
}

/** Art-deco tower with setbacks and a crown. */
export function deco(b: B, x0: number, z0: number, x1: number, z1: number, f: number, r: Rng) {
  const c = pick(r, [...LIME, 0xc9a98a, 0xb89a80, 0xd9d6cc]);
  const m = mat(c, { pat: PAT.PIERS, c2: 0x55626c, cw: 2.1, ch: FL, fx: 0.46, fy: 0.62, seed: ri(r, 0, 255), lit: 0.5 });
  let y = 0;
  let [X0, Z0, X1, Z1] = [x0, z0, x1, z1];
  shopBase(b, X0, Z0, X1, Z1, shade(c, 0.94), r, GF * 1.2, 0.15);
  y = GF * 1.2;
  const total = f * FL;
  const steps = [0.42, 0.26, 0.2, 0.12];
  const roof = mat(shade(c, 1.12));
  for (let i = 0; i < steps.length; i++) {
    const hh = Math.max(FL, Math.round((total * steps[i]) / FL) * FL);
    walls(b, X0, Z0, X1, Z1, y, y + hh, m);
    y += hh;
    b.box(X0 - 0.12, y - 0.5, Z0, X1 + 0.12, y + 0.7, Z1 + 0.12, mat(shade(c, 1.1)), { skip: 'L', top: roof });
    y += 0.2;
    const ins = Math.min(X1 - X0, Z1 - Z0) * 0.13;
    if (i < steps.length - 1) {
      X0 += ins;
      X1 -= ins;
      Z0 += ins * 0.6;
      Z1 -= ins;
    }
  }
  const cap = pick(r, [0x7fae9b, 0xb98a4b, 0x6f8f86, 0x8c6b55]);
  const w = (X1 - X0) / 2;
  const d = (Z1 - Z0) / 2;
  b.hip(X0, Z0, X1, Z1, y + 0.5, w * 1.5, w * 0.86, d * 0.86, mat(cap));
  mast(b, X0 + w, y + w * 1.4, Z0 + d, rr(r, 4, 9));
}

/** Residential tower with balconies. */
export function condo(b: B, x0: number, z0: number, x1: number, z1: number, f: number, r: Rng) {
  const c = pick(r, [0xefece4, 0xd9d4c8, 0xc48d6e, 0xb9b7b2, 0xe4d3b8]);
  const h = GF + (f - 1) * FL;
  shopBase(b, x0, z0, x1, z1, 0xd5d2ca, r, GF, 0.2);
  const g = pick(r, [0x54788a, 0x4a6677, 0x6b8f98]);
  const m = mat(c, { pat: PAT.BALCONY, c2: g, cw: 3.6, ch: FL, fx: 0.68, fy: 0.66, seed: ri(r, 0, 255), lit: 0.55 });
  const n = win(c, r, { cw: 2.8, fx: 0.5, c2: g });
  const flip = r() < 0.5;
  walls(b, x0, z0, x1, z1, GF, h, flip ? m : n, flip ? n : m);
  if (flip) for (let i = 1; i < f; i++) b.box(x0 + 0.6, GF + (i - 1) * FL - 0.1, z1, x1 - 0.6, GF + (i - 1) * FL + 0.12, z1 + 0.9, mat(shade(c, 1.06)), { skip: 'L' });
  else for (let i = 1; i < f; i++) b.box(x1, GF + (i - 1) * FL - 0.1, z0 + 0.6, x1 + 0.9, GF + (i - 1) * FL + 0.12, z1 - 0.6, mat(shade(c, 1.06)), { skip: 'LR' });
  flatRoof(b, x0, z0, x1, z1, h, mat(shade(c, 1.05)), mat(pick(r, ROOFS), { pat: PAT.ROOF, cw: 3 }), 1);
  roofStuff(b, x0 + 0.6, z0 + 0.6, x1 - 0.6, z1 - 0.6, h, r, { tower: 0.12, green: 0.55 });
}

/** Low industrial building. */
export function warehouse(b: B, x0: number, z0: number, x1: number, z1: number, f: number, r: Rng) {
  const c = pick(r, r() < 0.6 ? BRICK : [0xb9bdbb, 0x9fb0b3, 0xc9bda6, 0x8b9a94]);
  const h = 1 + f * 4.2;
  walls(b, x0, z0, x1, z1, 0, h, win(c, r, { cw: 4.4, ch: 4.2, fx: 0.6, fy: 0.44, lit: 0.2 }));
  const w = x1 - x0;
  for (let i = 0; i < Math.floor(w / 7); i++) {
    const X = x0 + 1.4 + i * 7;
    b.box(X, 0, z1, X + 4, 3.6, z1 + 0.06, mat(0xd6d8d5, { pat: PAT.CORRUGATED, cw: 0.5 }), { skip: 'tbLR' });
  }
  const t = r();
  if (t < 0.4) {
    const n = Math.max(2, Math.round((z1 - z0) / 5));
    const s = (z1 - z0) / n;
    for (let i = 0; i < n; i++) {
      const Z = z0 + i * s;
      b.quad([x0, h, Z + s], [x1, h, Z + s], [x1, h + 2.2, Z + s], [x0, h + 2.2, Z + s], mat(0x8fb0bb, { pat: PAT.CURTAIN, c2: 0xe0e2df, cw: 2, ch: 2.2, fx: 0.1, fy: 0.12, lit: 0.3 }));
      b.quad([x0, h + 2.2, Z + s], [x1, h + 2.2, Z + s], [x1, h, Z], [x0, h, Z], mat(shade(c, 1.1)));
      b.tri([x1, h, Z + s], [x1, h, Z], [x1, h + 2.2, Z + s], mat(c));
      b.tri([x0, h, Z], [x0, h, Z + s], [x0, h + 2.2, Z + s], mat(c));
    }
  } else {
    flatRoof(b, x0, z0, x1, z1, h, mat(shade(c, 0.9)), mat(pick(r, ROOFS), { pat: PAT.ROOF, cw: 2.4 }), 0.7);
    roofStuff(b, x0 + 1, z0 + 1, x1 - 1, z1 - 1, h, r, { tower: 0.3 });
    for (let i = 0; i < 3; i++) b.cbox(x0 + w * (0.25 + i * 0.24), h, z0 + (z1 - z0) * 0.5, 2, 0.5, 2.8, mat(0xeaf2f4));
  }
}

/** Small house with a pitched roof. */
export function house(b: B, x0: number, z0: number, x1: number, z1: number, r: Rng) {
  const c = pick(r, [0xe9e4d8, 0xd8c8ac, 0xb9c6c9, 0xa9b8a4, 0xc98d74, 0xe6d9a8, 0xb66a55, 0xcfd6d6]);
  const h = 6.2;
  walls(b, x0, z0, x1, z1, 0, h, win(c, r, { cw: 2.7, ch: 3.1, fx: 0.36, fy: 0.46, lit: 0.6 }));
  const rf = mat(pick(r, [0x6d5a52, 0x5b5f66, 0x8a5a48, 0x73706d, 0x4f5a5a]));
  if (r() < 0.6) b.gable(x0, z0, x1, z1, h, 3.4, rf, x1 - x0 > z1 - z0 ? 'x' : 'z', mat(c), 0.5);
  else b.hip(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, h, 3, (x1 - x0) * 0.42, (z1 - z0) * 0.32, rf);
  const cx = x0 + (x1 - x0) * 0.35;
  b.box(cx - 1.6, 2.7, z1, cx + 1.6, 2.95, z1 + 1.7, rf, { skip: 'L' });
  b.box(cx - 0.55, 0, z1, cx + 0.55, 2.3, z1 + 0.05, mat(pick(r, [0x7c2f2f, 0x2f5068, 0x3c5a48, 0xe0b04a])), { skip: 'tbLR' });
  b.box(cx - 1.5, 0, z1 + 1.45, cx - 1.3, 2.7, z1 + 1.65, mat(0xf2efe8));
  b.box(cx + 1.3, 0, z1 + 1.45, cx + 1.5, 2.7, z1 + 1.65, mat(0xf2efe8));
  b.cbox(x1 - 1.6, h + 0.6, z0 + 1.8, 0.9, 3.6, 0.9, mat(0x9a5a48));
}

export function church(b: B, x0: number, z0: number, x1: number, z1: number, r: Rng) {
  const c = pick(r, [0xcfc3ae, 0x9b7763, 0xb9b0a4]);
  const w = x1 - x0;
  const m = mat(c, { pat: PAT.ARCH, c2: 0x5a5f86, cw: 3.4, ch: 9, fx: 0.42, fy: 0.62, seed: 7, lit: 0.7 });
  walls(b, x0, z0, x1, z1 - 3, 0, 9, m);
  b.gable(x0, z0, x1, z1 - 3, 9, w * 0.42, mat(0x5e6e6a), 'z', mat(c));
  const cx = (x0 + x1) / 2;
  const t = Math.min(3, w * 0.2);
  walls(b, cx - t, z1 - 5, cx + t, z1, 0, 17, { ...m, ch: 8.5, cw: t * 2 });
  b.hip(cx - t - 0.3, z1 - 5.2, cx + t + 0.3, z1 + 0.3, 17, 12, t + 0.3, 2.75, mat(0x4f7a6c));
  b.box(cx - 0.9, 0, z1, cx + 0.9, 3.4, z1 + 0.08, mat(0x6b3f2e), { skip: 'tbLR' });
}

/** Inset a convex outline by d. */
export function insetPoly(p: P2[], d: number): P2[] {
  let area = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    area += p[i][0] * q[1] - q[0] * p[i][1];
  }
  const s = area > 0 ? 1 : -1;
  return p.map((c, i) => {
    const a = p[(i + p.length - 1) % p.length];
    const n = p[(i + 1) % p.length];
    const e1 = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const e2 = Math.hypot(n[0] - c[0], n[1] - c[1]) || 1;
    const n1: P2 = [(-(c[1] - a[1]) / e1) * s, ((c[0] - a[0]) / e1) * s];
    const n2: P2 = [(-(n[1] - c[1]) / e2) * s, ((n[0] - c[0]) / e2) * s];
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    const f = d / Math.max(0.35, k);
    return [c[0] + (n1[0] + n2[0]) * f, c[1] + (n1[1] + n2[1]) * f];
  });
}

/** Building on any convex plot, for the blocks cut by Broadway. */
export function polyBuilding(b: B, pts: P2[], f: number, r: Rng, c = pick(r, [...LIME, ...BRICK, ...CONC])) {
  const h = GF + (f - 1) * FL;
  b.extrude(pts, 0, GF, mat(shade(c, 0.9), { pat: PAT.SHOP, cw: 5, ch: GF, c2: 0x5f7a86, seed: ri(r, 0, 255) }), { top: null });
  b.extrude(pts, GF, h, f > 14 ? mat(c, { pat: PAT.PIERS, c2: 0x4d6472, cw: 2, ch: FL, fx: 0.6, fy: 0.62, seed: ri(r, 0, 255), lit: 0.55 }) : win(c, r, { cw: 2.4, fx: 0.5, fy: 0.6 }), { top: null });
  const t = mat(shade(c, 1.12));
  const out = insetPoly(pts, -0.5);
  b.extrude(insetPoly(pts, -0.2), GF - 0.2, GF + 0.3, t);
  b.extrude(out, h - 0.1, h + 0.9, t, { top: t });
  const inn = insetPoly(pts, 0.6);
  b.poly(inn, h + 0.92, mat(pick(r, ROOFS), { pat: PAT.ROOF, cw: 3 }));
  let cx = 0;
  let cz = 0;
  for (const p of inn) {
    cx += p[0] / inn.length;
    cz += p[1] / inn.length;
  }
  if (r() < 0.5) waterTower(b, cx, h + 0.92, cz, 0.9);
  else hvac(b, cx, h + 0.92, cz, 1);
}

export type Style = 'brownstone' | 'walkup' | 'prewar' | 'loft' | 'slab' | 'glass' | 'deco' | 'condo' | 'warehouse' | 'house' | 'church';

export function building(b: B, s: Style, x0: number, z0: number, x1: number, z1: number, f: number, r: Rng) {
  if (s === 'brownstone') brownstones(b, x0, z0, x1, z1, r);
  else if (s === 'walkup') walkup(b, x0, z0, x1, z1, Math.min(7, f), r);
  else if (s === 'prewar') prewar(b, x0, z0, x1, z1, f, r);
  else if (s === 'loft') loft(b, x0, z0, x1, z1, Math.min(8, f), r);
  else if (s === 'slab') slab(b, x0, z0, x1, z1, f, r);
  else if (s === 'glass') glassTower(b, x0, z0, x1, z1, f, r);
  else if (s === 'deco') deco(b, x0, z0, x1, z1, f, r);
  else if (s === 'condo') condo(b, x0, z0, x1, z1, f, r);
  else if (s === 'warehouse') warehouse(b, x0, z0, x1, z1, Math.min(3, f), r);
  else if (s === 'house') house(b, x0, z0, x1, z1, r);
  else church(b, x0, z0, x1, z1, r);
}

/** Colour helper shared with landmarks. */
export const tint = mixColor;
