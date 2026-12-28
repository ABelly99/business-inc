import { type Mat, type MeshBuilder, mat, PAT, type P2, shade } from '../mesh';
import { slabX } from './actors';
import { band, flatRoof, hvac, insetPoly, mast, rngFrom, walls } from './buildings';

type B = MeshBuilder;
const F = 3.5;
const piers = (c: number, g: number, o: Partial<Mat> = {}): Mat => mat(c, { pat: PAT.PIERS, c2: g, cw: 2, ch: F, fx: 0.48, fy: 0.62, seed: 5, lit: 0.55, ...o });
const glass = (c: number, l: number, o: Partial<Mat> = {}): Mat => mat(c, { pat: PAT.CURTAIN, c2: l, cw: 2.2, ch: F, fx: 0.08, fy: 0.1, seed: 9, lit: 0.6, ...o });
const roof = (c = 0xd3cfc7): Mat => mat(c, { pat: PAT.ROOF, cw: 3 });

function tier(b: B, x: number, z: number, w: number, d: number, y0: number, y1: number, m: Mat, trim: number) {
  walls(b, x - w / 2, z - d / 2, x + w / 2, z + d / 2, y0, y1, m);
  flatRoof(b, x - w / 2, z - d / 2, x + w / 2, z + d / 2, y1, mat(trim), roof(shade(trim, 1.05)), 0.9, 0.5);
}

export function empireState(b: B, x: number, z: number) {
  const c = 0xd9d0bf;
  const t = 0xe7dfd0;
  const m = piers(c, 0x5a6670, { cw: 2.2, fx: 0.42 });
  walls(b, x - 21, z - 14, x + 21, z + 14, 0, 6, mat(c, { pat: PAT.ARCH, c2: 0x4c5c66, cw: 4.6, ch: 6, fx: 0.55, fy: 0.75, seed: 2, lit: 1 }));
  tier(b, x, z, 42, 28, 6, 20, m, t);
  tier(b, x, z, 33, 23, 20, 62, m, t);
  tier(b, x, z, 27, 19, 62, 80, m, t);
  tier(b, x, z, 22, 16, 80, 142, m, t);
  tier(b, x, z, 18, 13, 142, 152, m, t);
  tier(b, x, z, 11, 9, 152, 158, m, t);
  const s = mat(0xcfd3d2, { pat: PAT.CORRUGATED, cw: 0.9 });
  b.lathe(x, z, [[4.4, 158], [4.2, 166], [3.4, 168], [3.3, 172], [2.2, 175], [0.9, 176.5]], 12, s);
  b.lathe(x, z, [[4.5, 164], [4.6, 166.6]], 12, mat(0xf2e6b4, { em: 0.75 }));
  b.cyl(x, z, 0.7, 176, 196, 6, mat(0xcdd0cf), null, 0.12);
  b.blob(x, 196, z, 0.35, 0.35, 0.35, 5, 3, mat(0xff4a3a, { em: 1 }));
}

export function chrysler(b: B, x: number, z: number) {
  const c = 0xdcdad3;
  const m = piers(c, 0x59636c, { cw: 1.9, fx: 0.4 });
  tier(b, x, z, 25, 25, 0, 24, m, 0xe9e7e0);
  tier(b, x, z, 21, 21, 24, 44, m, 0xe9e7e0);
  walls(b, x - 8, z - 8, x + 8, z + 8, 44, 112, m);
  band(b, x - 8, z - 8, x + 8, z + 8, 109, 1.2, 0.4, mat(0x8d9296));
  const steel = mat(0xc9d2d6);
  const dark = mat(0x5b6870);
  let y = 112;
  let w = 8;
  for (let i = 0; i < 6; i++) {
    const h = 5.2 - i * 0.35;
    const n = w * 0.78;
    // rounded sunburst tiers
    const arc: P2[] = [];
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI - (k / 8) * Math.PI;
      arc.push([Math.cos(a) * w, Math.max(0, Math.sin(a)) * h * 1.25]);
    }
    for (let k = 0; k < 8; k++) {
      const p = arc[k];
      const q = arc[k + 1];
      b.quad([x + p[0], y, z + w * 0.99], [x + q[0], y, z + w * 0.99], [x + q[0], y + q[1], z + w * 0.99], [x + p[0], y + p[1], z + w * 0.99], steel);
      b.quad([x + w * 0.99, y, z - p[0]], [x + w * 0.99, y, z - q[0]], [x + w * 0.99, y + q[1], z - q[0]], [x + w * 0.99, y + p[1], z - p[0]], steel);
      b.quad([x + p[0], y + p[1], z + w * 0.99], [x + q[0], y + q[1], z + w * 0.99], [x + q[0] * 0.8, y + q[1] + 0.5, z], [x + p[0] * 0.8, y + p[1] + 0.5, z], mat(0xdfe6e8));
      b.quad([x + w * 0.99, y + p[1], z - p[0]], [x + w * 0.99, y + q[1], z - q[0]], [x, y + q[1] + 0.5, z - q[0] * 0.8], [x, y + p[1] + 0.5, z - p[0] * 0.8], mat(0xb9c4c9));
    }
    for (const s of [-0.62, -0.31, 0, 0.31, 0.62]) {
      const hh = h * Math.sqrt(1 - s * s) * 0.95;
      const lm = mat(0xffe9a8, { em: 0.85 });
      b.tri([x + (s - 0.1) * w, y + 0.2, z + w], [x + (s + 0.1) * w, y + 0.2, z + w], [x + s * w, y + hh, z + w], lm);
      b.tri([x + w, y + 0.2, z - (s - 0.1) * w], [x + w, y + 0.2, z - (s + 0.1) * w], [x + w, y + hh, z - s * w], lm);
    }
    b.box(x - w, y - 0.3, z - w, x + w, y + 0.1, z + w, dark, { skip: 'L' });
    y += h;
    w = n;
  }
  b.lathe(x, z, [[w * 1.2, y - 2], [0.5, y + 7], [0.08, y + 24]], 8, steel);
}

export function oneWorldTrade(b: B, x: number, z: number) {
  const h0 = 14;
  const h1 = 182;
  const r = 12.5;
  walls(b, x - r, z - r, x + r, z + r, 0, h0, mat(0xb9cdd4, { pat: PAT.CORRUGATED, cw: 0.9 }));
  const lo: P2[] = [[-r, r], [r, r], [r, -r], [-r, -r]];
  const q = r * 0.99;
  const hi: P2[] = [[0, q], [q, 0], [0, -q], [-q, 0]];
  const g = [0x6fa3bf, 0x86b8cf, 0x4f86a5, 0x3f718f, 0x5a8fad, 0x477a98, 0x6699b5, 0x7cb0c8];
  for (let i = 0; i < 4; i++) {
    const a = lo[i];
    const c = lo[(i + 1) % 4];
    const u = hi[i];
    const v = hi[(i + 1) % 4];
    const G = (k: number): Mat => glass(g[k], 0xa9cbd8, { cw: 2.4, ch: 4.2, fx: 0.05, fy: 0.07 });
    // upright triangle on each side, inverted triangle on each chamfer
    b.tri([x + a[0], h0, z + a[1]], [x + c[0], h0, z + c[1]], [x + u[0], h1, z + u[1]], { ...G(i), pat: PAT.FLAT });
    b.tri([x + c[0], h0, z + c[1]], [x + v[0], h1, z + v[1]], [x + u[0], h1, z + u[1]], { ...G(i + 4), pat: PAT.FLAT });
  }
  // floor lines
  for (let k = 1; k < 26; k++) {
    const y = h0 + (h1 - h0) * (k / 26);
    const t = k / 26;
    const pts: P2[] = [];
    for (let i = 0; i < 4; i++) {
      const a = lo[i];
      const u = hi[i];
      const p = lo[(i + 3) % 4];
      const up = hi[(i + 3) % 4];
      pts.push([x + a[0] * (1 - t) + up[0] * t, z + a[1] * (1 - t) + up[1] * t]);
      pts.push([x + a[0] * (1 - t) + u[0] * t, z + a[1] * (1 - t) + u[1] * t]);
      void p;
    }
    b.extrude(insetPoly(pts, -0.04), y, y + 0.35, mat(0xa3c4d2), { top: null });
  }
  const top: P2[] = hi.map(([a, c]) => [x + a, z + c]);
  b.extrude(top, h1, h1 + 3, mat(0xc6dae1), { top: roof(0xb9c4c8) });
  b.cyl(x, z, 4.5, h1 + 3, h1 + 4.5, 14, mat(0xdfe5e7));
  b.cyl(x, z, 0.9, h1 + 4, h1 + 44, 6, mat(0xdfe3e4), null, 0.15);
  for (let i = 0; i < 4; i++) b.beam([x + Math.cos(i * 1.57) * 4, h1 + 4.5, z + Math.sin(i * 1.57) * 4], [x, h1 + 22, z], 0.12, mat(0xc9ced0));
  b.blob(x, h1 + 44, z, 0.5, 0.5, 0.5, 5, 3, mat(0xff4a3a, { em: 1 }));
}

export function rockefeller(b: B, x: number, z: number) {
  const c = 0xd8cdb8;
  const m = piers(c, 0x5d6972, { cw: 1.8, fx: 0.4 });
  tier(b, x, z, 40, 17, 0, 40, m, 0xe4dac8);
  tier(b, x - 2, z, 33, 14, 40, 96, m, 0xe4dac8);
  tier(b, x - 3, z, 25, 11.5, 96, 122, m, 0xe4dac8);
  hvac(b, x - 3, 122.2, z, 1.2);
  // rink with flags
  b.box(x - 9, 0.3, z + 11, x + 9, 0.5, z + 17.4, mat(0xf2efe6), { top: mat(0xdff1f7) });
  for (let i = 0; i < 7; i++) {
    const X = x - 9 + i * 3;
    b.cyl(X, z + 17.9, 0.07, 0.3, 4.4, 4, mat(0xe9e9e6), null);
    b.quad2([X, 3.2, z + 17.9], [X + 1.5, 3.2, z + 17.9], [X + 1.5, 4.2, z + 17.9], [X, 4.2, z + 17.9], mat([0xc2413b, 0x2f5fa8, 0xe0b23c, 0x2f8a5a, 0xf0efe9, 0xd97a35, 0x6a4f9c][i]));
  }
  b.lathe(x, z + 10.2, [[0.9, 0.5], [0.5, 1.4], [0.9, 2.2], [0.3, 3.4]], 8, mat(0xe3b64a));
}

export function grandCentral(b: B, x: number, z: number) {
  const c = 0xd9ccb2;
  walls(b, x - 23, z - 4, x + 23, z + 15, 0, 15, mat(c, { pat: PAT.ARCH, c2: 0x53626c, cw: 7.6, ch: 15, fx: 0.6, fy: 0.74, seed: 3, lit: 1 }));
  flatRoof(b, x - 23, z - 4, x + 23, z + 15, 15, mat(shade(c, 1.1)), mat(0x7f9c8c, { pat: PAT.ROOF, cw: 2.6 }), 1.4, 0.8);
  band(b, x - 23, z - 4, x + 23, z + 15, 14.2, 1, 0.6, mat(shade(c, 1.1)));
  for (const s of [-11.4, -3.8, 3.8, 11.4]) b.cyl(x + s, z + 15.4, 0.6, 0.3, 13.6, 8, mat(shade(c, 1.12)), null);
  b.blob(x, 17.6, z + 14.8, 2, 2, 0.6, 10, 6, mat(0xf4ecd0, { em: 0.5 }));
  b.box(x - 4, 15.4, z + 13.4, x + 4, 16.4, z + 15, mat(shade(c, 1.1)), { skip: 'L' });
  // slab tower behind
  const pts: P2[] = [[x - 19, z - 13], [x - 11, z - 17], [x + 11, z - 17], [x + 19, z - 13], [x + 19, z - 9], [x + 11, z - 5], [x - 11, z - 5], [x - 19, z - 9]];
  b.extrude(pts, 0, 118, mat(0xc9c6bd, { pat: PAT.PIERS, c2: 0x5f6c74, cw: 1.7, ch: F, fx: 0.55, fy: 0.55, seed: 21, lit: 0.6 }), { top: roof() });
  b.extrude(insetPoly(pts, -0.3), 60, 63, mat(0x8d8f8e));
  b.extrude(insetPoly(pts, 1.6), 118, 122, mat(0xb9b6ad, { pat: PAT.CORRUGATED, cw: 0.8 }), { top: roof(0xc9c6bd) });
}

export function unitedNations(b: B, x: number, z: number) {
  walls(b, x - 4.2, z - 20, x + 4.2, z + 8, 0, 92, { ...glass(0x5f9a9a, 0xb9d2cc, { cw: 1.6, fx: 0.12 }), pat: PAT.CURTAIN }, glass(0x5f9a9a, 0xb9d2cc, { cw: 1.6, fx: 0.12 }));
  b.box(x - 4.4, 0, z + 7.7, x + 4.4, 93, z + 8.3, mat(0xe9e6dc), { skip: 'L' });
  b.box(x - 4.4, 92, z - 20, x + 4.4, 93, z + 8, mat(0xe9e6dc), { top: roof(), skip: 'L' });
  // assembly hall with a sweeping roof
  slabX(b, [[z + 12, 0], [z + 30, 0], [z + 30, 9], [z + 24, 6.4], [z + 18, 6], [z + 12, 7.6]], x - 7, x + 8, mat(0xe6e2d8), mat(0xe6e2d8));
  b.lathe(x, z + 21, [[3.4, 6], [3, 8], [1.6, 9.2], [0.001, 9.6]], 12, mat(0xb9c6c4));
  for (let i = 0; i < 12; i++) {
    const Z = z - 20 + i * 4.4;
    b.cyl(x - 11, Z, 0.06, 0.3, 5, 4, mat(0xe9e9e6), null);
    b.quad2([x - 11, 3.7, Z], [x - 9.3, 3.7, Z], [x - 9.3, 4.8, Z], [x - 11, 4.8, Z], mat([0x5b93c9, 0xc2413b, 0xe0b23c, 0x2f8a5a, 0xf0efe9][i % 5]));
  }
}

export function citigroup(b: B, x: number, z: number) {
  const m = mat(0xd5dadb, { pat: PAT.RIBBON, c2: 0x5a7180, cw: 2, ch: F, fy: 0.48, seed: 8, lit: 0.6 });
  b.cbox(x, 0, z, 6, 16, 6, mat(0xb9bfc1));
  for (const [i, j] of [[0, 9.4], [9.4, 0], [-9.4, 0]]) b.cbox(x + i, 0, z + j, 3.4, 16, 3.4, mat(0xdfe3e3));
  walls(b, x - 11, z - 11, x + 11, z + 11, 16, 108, m);
  b.quad([x - 11, 16, z - 11], [x + 11, 16, z - 11], [x + 11, 16, z + 11], [x - 11, 16, z + 11], mat(0xaab0b2));
  b.quad([x - 11, 108, z + 11], [x + 11, 108, z + 11], [x + 11, 128, z - 9], [x - 11, 128, z - 9], mat(0x40586f, { pat: PAT.CURTAIN, c2: 0xb9c6cf, cw: 2.75, ch: 2.36, fx: 0.07, fy: 0.07 }));
  b.quad([x + 11, 108, z + 11], [x + 11, 108, z - 11], [x + 11, 128, z - 11], [x + 11, 128, z - 9], mat(0xc6cccd));
  b.tri([x - 11, 108, z - 11], [x - 11, 108, z + 11], [x - 11, 128, z - 9], mat(0xdfe3e3));
}

export function parkTower(b: B, x: number, z: number) {
  const m = mat(0xeeece6, { pat: PAT.WIN, c2: 0x5a6d79, cw: 2.4, ch: 4.2, fx: 0.72, fy: 0.72, seed: 4, lit: 0.4 });
  walls(b, x - 7.2, z - 7.2, x + 7.2, z + 7.2, 0, 188, m);
  for (const y of [38, 75, 112, 150]) b.box(x - 7.3, y, z - 7.3, x + 7.3, y + 3.4, z + 7.3, mat(0xc9c7c1, { pat: PAT.WIN, c2: 0x39454d, cw: 2.4, ch: 3.4, fx: 0.72, fy: 0.8 }), { skip: 'tL' });
  flatRoof(b, x - 7.2, z - 7.2, x + 7.2, z + 7.2, 188, mat(0xf4f2ec), roof(), 1);
}

export function woolworth(b: B, x: number, z: number) {
  const c = 0xe6dcc6;
  const m = piers(c, 0x5d6a72, { cw: 1.7, fx: 0.44 });
  const cu = mat(0x6fa793);
  tier(b, x, z, 26, 22, 0, 52, m, 0xefe7d4);
  walls(b, x - 6.6, z - 1, x + 6.6, z + 11.2, 0, 90, m);
  band(b, x - 6.6, z - 1, x + 6.6, z + 11.2, 88, 2, 0.4, mat(0xefe7d4));
  walls(b, x - 5.2, z + 0.4, x + 5.2, z + 9.8, 90, 100, m);
  b.hip(x - 5.6, z, x + 5.6, z + 10.2, 100, 13, 4.2, 3.7, cu);
  for (const [i, j] of [[-6, -0.4], [6, -0.4], [-6, 10.6], [6, 10.6]]) b.lathe(x + i, z + j, [[0.9, 88], [0.9, 94], [0.05, 99]], 6, cu);
  b.lathe(x, z + 5.1, [[1.4, 113], [1.3, 116], [0.05, 123]], 8, cu);
}

export function stockExchange(b: B, x: number, z: number) {
  const c = 0xe6dfd0;
  walls(b, x - 14, z - 10, x + 14, z + 7, 0, 24, mat(c, { pat: PAT.WIN, c2: 0x55646e, cw: 3.4, ch: 6, fx: 0.44, fy: 0.6, lit: 0.8 }));
  flatRoof(b, x - 14, z - 10, x + 14, z + 7, 24, mat(shade(c, 1.1)), roof(), 1.1);
  b.box(x - 14.5, 0, z + 7, x + 14.5, 5, z + 10.5, mat(shade(c, 0.97), { pat: PAT.STONE, cw: 2.4, ch: 1.2 }), { skip: 'L' });
  b.box(x - 12, 5, z + 6.9, x + 12, 18, z + 7.1, mat(0x4f6470, { pat: PAT.CURTAIN, c2: 0xb9b19f, cw: 2, ch: 2.6, fx: 0.1, fy: 0.1, lit: 1 }), { skip: 'tbL' });
  for (let i = 0; i < 7; i++) b.cyl(x - 11.4 + i * 3.8, z + 9.2, 0.82, 5, 17.6, 9, mat(0xf2ecdf), null, 0.68);
  b.box(x - 13.6, 17.6, z + 7, x + 13.6, 19.6, z + 10.6, mat(0xf2ecdf), { skip: 'L' });
  b.tri([x - 14, 19.6, z + 10.8], [x + 14, 19.6, z + 10.8], [x, 25, z + 10.8], mat(0xf6f1e6));
  b.quad([x + 14, 19.6, z + 10.8], [x + 14, 19.6, z + 7], [x, 25, z + 7], [x, 25, z + 10.8], mat(0xdcd4c4));
  b.quad([x - 14, 19.6, z + 7], [x - 14, 19.6, z + 10.8], [x, 25, z + 10.8], [x, 25, z + 7], mat(0xf2ecdf));
  // three flags
  for (const s of [-6, 0, 6]) b.quad2([x + s - 1.6, 11, z + 10.9], [x + s + 1.6, 11, z + 10.9], [x + s + 1.6, 16.4, z + 10.9], [x + s - 1.6, 16.4, z + 10.9], mat(0xb93b3f, { pat: PAT.STRIPES, c2: 0xf5f3ee, cw: 0.9 }));
}

export function stPatricks(b: B, x: number, z: number) {
  const c = 0xdcd8cd;
  const m = mat(c, { pat: PAT.ARCH, c2: 0x5c6488, cw: 3.2, ch: 11, fx: 0.44, fy: 0.66, seed: 7, lit: 0.8 });
  walls(b, x - 8, z - 15, x + 8, z + 10, 0, 11, m);
  b.gable(x - 8, z - 15, x + 8, z + 10, 11, 9, mat(0x707c80), 'z', mat(c), 0.3);
  for (const s of [-7, 7]) {
    walls(b, x + s - 2.6, z + 8, x + s + 2.6, z + 13.2, 0, 25, { ...m, cw: 2.6, ch: 8.3 });
    b.lathe(x + s, z + 10.6, [[3.3, 25], [0.05, 47]], 8, mat(0xd3cfc4));
    for (const [i, j] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) b.lathe(x + s + i, z + 10.6 + j, [[0.5, 25], [0.02, 30]], 5, mat(0xe6e2d8));
  }
  b.tri([x - 4.4, 11, z + 12.6], [x + 4.4, 11, z + 12.6], [x, 20, z + 12.6], mat(c));
  b.box(x - 4.4, 0, z + 9, x + 4.4, 11, z + 12.6, mat(c, { pat: PAT.ARCH, c2: 0x6a3f2c, cw: 2.9, ch: 11, fx: 0.6, fy: 0.6 }), { skip: 'tL' });
  b.disc(0, 0, 0, 0.01, 3, mat(c));
}

export function arena(b: B, x: number, z: number) {
  b.cyl(x, z, 19, 0, 17, 32, mat(0xcbbfa9, { pat: PAT.PIERS, c2: 0x6b6459, cw: 2.6, ch: 17, fx: 0.4, fy: 0.9, lit: 0.8 }), roof(0xdad4c8));
  b.cyl(x, z, 19.5, 13.2, 15.4, 32, mat(0xe9e2d3), null);
  b.cyl(x, z, 12, 17, 18.6, 24, mat(0xb9b2a6), roof(0xe4dfd5));
  b.box(x - 9, 0, z + 17.4, x + 9, 6, z + 21.6, mat(0xe5e1d8), { left: mat(0x5b7482, { pat: PAT.CURTAIN, c2: 0xe5e1d8, cw: 2.2, ch: 3, lit: 1, fx: 0.1, fy: 0.1 }), skip: 'L' });
  b.box(x - 7, 6.4, z + 21, x + 7, 10.6, z + 21.4, mat(0x222831), { left: mat(0x222831, { pat: PAT.LED, cw: 14, ch: 4.2, seed: 11 }), skip: 'L' });
}

export function guggenheim(b: B, x: number, z: number) {
  const w = mat(0xf3f0e8);
  const d = mat(0x8a9499);
  let r = 7.2;
  let y = 0;
  for (let i = 0; i < 5; i++) {
    b.cyl(x, z, r - 0.7, y, y + 0.9, 24, d, null);
    b.cyl(x, z, r, y + 0.9, y + 3.6, 24, w, w, r + 0.75);
    y += 3.6;
    r += 0.85;
  }
  b.lathe(x, z, [[r - 2, y], [r * 0.4, y + 1.6], [0.001, y + 1.9]], 24, mat(0xaecad3));
  b.box(x + 5, 0, z - 6, x + 17, 12, z + 6, mat(0xefece4, { pat: PAT.RIBBON, c2: 0x7a8b94, cw: 2, ch: 4, fy: 0.26 }), { top: roof(0xe7e4dc), skip: 'L' });
}

export function washingtonArch(b: B, x: number, z: number) {
  const m = mat(0xf1ede2, { pat: PAT.STONE, cw: 1.8, ch: 0.9 });
  b.box(x - 6, 0, z - 2, x - 2.6, 9, z + 2, m);
  b.box(x + 2.6, 0, z - 2, x + 6, 9, z + 2, m);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    const c = ((i + 1) / 8) * Math.PI;
    const p: P2 = [x - Math.cos(a) * 2.6, 6.4 + Math.sin(a) * 2.6];
    const q: P2 = [x - Math.cos(c) * 2.6, 6.4 + Math.sin(c) * 2.6];
    b.quad([p[0], p[1], z + 2], [q[0], q[1], z + 2], [q[0], 12, z + 2], [p[0], 12, z + 2], m);
    b.quad([p[0], p[1], z - 2], [q[0], q[1], z - 2], [q[0], q[1], z + 2], [p[0], p[1], z + 2], mat(0xcfcabd));
  }
  b.box(x - 6, 9, z - 2, x + 6, 12, z + 2, m, { skip: 'l' });
  b.box(x - 6, 9, z + 1.9, x - 2.6, 12, z + 2, m, { skip: 'tb' });
  b.box(x + 2.6, 9, z + 1.9, x + 6, 12, z + 2, m, { skip: 'tb' });
  b.box(x - 6.5, 12, z - 2.5, x + 6.5, 14.2, z + 2.5, mat(0xf6f2e8), { skip: 'L' });
}

export function flatiron(b: B, pts: P2[]) {
  const c = 0xdccdb0;
  b.extrude(pts, 0, 7, mat(0xe4d8c0, { pat: PAT.SHOP, cw: 4, ch: 7, c2: 0x5f7a86, seed: 9 }), { top: null });
  b.extrude(pts, 7, 66, mat(c, { pat: PAT.WIN, c2: 0x4e5d68, cw: 2.1, ch: F, fx: 0.52, fy: 0.6, seed: 77, lit: 0.55 }), { top: null });
  for (const y of [7, 14, 52]) b.extrude(insetPoly(pts, -0.3), y, y + 0.7, mat(0xeadfc9));
  const t = mat(0xeadfc9);
  b.extrude(insetPoly(pts, -0.7), 64.5, 66.8, t, { top: t });
  b.poly(insetPoly(pts, 0.8), 66.9, roof());
}

export function statueOfLiberty(b: B, x: number, z: number) {
  const st = mat(0xcfc4ae, { pat: PAT.STONE, cw: 2.2, ch: 1.4 });
  const star: P2[] = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const r = i % 2 ? 11.5 : 16.5;
    star.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
  }
  b.extrude(star, 0, 3.4, st, { top: mat(0xb7c98a) });
  b.hip(x - 7.5, z - 7.5, x + 7.5, z + 7.5, 3.4, 5, 2.2, 2.2, st);
  b.hip(x - 4.6, z - 4.6, x + 4.6, z + 4.6, 8.4, 13, 1.3, 1.3, st);
  b.box(x - 3.9, 21.4, z - 3.9, x + 3.9, 22.4, z + 3.9, mat(0xe0d6c2));
  const g = mat(0x7fb8a4);
  const g2 = mat(0x93c9b5);
  b.lathe(x, z, [[2.9, 22.4], [2.6, 27], [2.15, 33], [2.0, 37], [2.3, 39.4], [1.2, 41], [0.7, 41.8]], 12, g, { sz: 0.85 });
  for (let i = 0; i < 6; i++) {
    const a = 0.2 + i * 0.5;
    b.beam([x + Math.cos(a) * 2.7, 22.6, z + Math.sin(a) * 2.4], [x + Math.cos(a) * 1.8, 38, z + Math.sin(a) * 1.6], 0.45, g2, 0.2);
  }
  b.blob(x, 43.2, z, 1.05, 1.35, 1.1, 10, 6, g2);
  b.cyl(x, z, 1.25, 43.9, 44.5, 10, g);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI;
    b.beam([x + Math.cos(a) * 0.9, 44.3, z + 0.5], [x + Math.cos(a) * 2.5, 44.6 + Math.sin(a) * 2, z + 0.6], 0.26, g2, 0.05);
  }
  // raised arm with torch
  b.beam([x - 1.7, 39.6, z + 0.4], [x - 3.2, 48.6, z + 0.9], 1.05, g, 0.7);
  b.cyl(x - 3.3, z + 0.95, 0.75, 48.6, 49.3, 8, g2);
  b.lathe(x - 3.3, z + 0.95, [[0.5, 49.3], [0.75, 50.3], [0.05, 52]], 8, mat(0xf6b93c, { em: 0.9 }));
  // tablet
  b.push().translate(x + 2.1, 35.6, z + 1.5).rotZ(-0.25);
  b.cbox(0, 0, 0, 1.6, 3, 0.5, g2);
  b.pop();
  b.beam([x + 1.8, 39.2, z + 0.5], [x + 2.6, 36.6, z + 1.6], 0.9, g, 0.7);
}

/** Suspension bridge running along x between two z-parallel shores. Deck height varies with a gentle arch. */
export function suspensionBridge(b: B, x0: number, x1: number, z: number, o: { w: number; deck: number; tower: number; towers: [number, number]; stone?: boolean; c: number; ramp: number }) {
  const { w, deck, tower, towers, c } = o;
  const yAt = (x: number) => bridgeHeight(x, x0, x1, o.ramp, deck);
  const n = 40;
  const rail = mat(shade(c, 0.95));
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n;
    const d = x0 + ((x1 - x0) * (i + 1)) / n;
    const ya = yAt(a);
    const yb = yAt(d);
    b.quad([a, ya, z + w / 2], [d, yb, z + w / 2], [d, yb, z - w / 2], [a, ya, z - w / 2], mat(0x86898c, { pat: PAT.ROAD, c2: 0xf3f2ec, cw: 7, ch: w, fx: 0.9 }), d - a, w);
    b.quad([a, ya - 1.5, z + w / 2 + 0.3], [d, yb - 1.5, z + w / 2 + 0.3], [d, yb + 0.9, z + w / 2 + 0.3], [a, ya + 0.9, z + w / 2 + 0.3], mat(c, { pat: PAT.CORRUGATED, cw: 1.6 }));
    b.quad([a, ya + 0.9, z + w / 2 + 0.3], [d, yb + 0.9, z + w / 2 + 0.3], [d, yb + 0.9, z + w / 2], [a, ya + 0.9, z + w / 2], rail);
    b.quad([a, ya, z - w / 2], [d, yb, z - w / 2], [d, yb + 0.9, z - w / 2], [a, ya + 0.9, z - w / 2], rail);
    b.quad([d, yb - 1.5, z - w / 2], [a, ya - 1.5, z - w / 2], [a, ya + 0.9, z - w / 2], [d, yb + 0.9, z - w / 2], rail);
  }
  // approach piers
  for (let x = x0 + 12; x < x1 - 8; x += 16) {
    if (x > towers[0] - 14 && x < towers[1] + 14) continue;
    const y = yAt(x);
    if (y > 3) b.box(x - 1.2, -2, z - w / 2 + 1, x + 1.2, y - 1.2, z + w / 2 - 1, mat(o.stone ? 0xb9a589 : shade(c, 1.1)), { skip: 'tL' });
  }
  const tm = o.stone ? mat(0xcdb795, { pat: PAT.STONE, cw: 2.4, ch: 1.3 }) : mat(c);
  for (const t of towers) {
    if (o.stone) {
      const legs = [-w / 2 - 0.6, 0, w / 2 + 0.6];
      for (const l of legs) b.box(t - 2.2, -3, z + l - 1.5, t + 2.2, tower - 4, z + l + 1.5, tm, { skip: 't' });
      b.box(t - 2.3, tower - 5, z - w / 2 - 2.2, t + 2.3, tower, z + w / 2 + 2.2, tm);
      b.box(t - 2.7, tower, z - w / 2 - 2.6, t + 2.7, tower + 1.4, z + w / 2 + 2.6, mat(0xdcc9a8));
      for (const s of [-1, 1]) {
        const zc = (s * (w / 2 + 0.6)) / 2;
        for (const k of [-1, 1]) b.tri2([t + 2.25, tower - 5, z + zc + k * 2.2], [t + 2.25, tower - 9.5, z + zc + k * 2.3], [t + 2.25, tower - 5, z + zc], tm);
      }
      b.box(t - 4, -3, z - w / 2 - 3.5, t + 4, 1.5, z + w / 2 + 3.5, mat(0xb59f7c, { pat: PAT.STONE, cw: 2.4, ch: 1.2 }));
    } else {
      for (const s of [-1, 1]) b.box(t - 1.3, -3, z + s * (w / 2 + 0.6) - 1, t + 1.3, tower, z + s * (w / 2 + 0.6) + 1, tm);
      for (const y of [deck - 4, tower - 2.6, (deck + tower) / 2 + 4]) b.box(t - 0.9, y, z - w / 2 - 0.6, t + 0.9, y + 2, z + w / 2 + 0.6, tm);
      b.box(t - 3.4, -3, z - w / 2 - 3, t + 3.4, 1, z + w / 2 + 3, mat(0xc9c2b4));
    }
  }
  // cables and hangers
  const cab = mat(o.stone ? 0xb9ac94 : shade(c, 1.08));
  const seg = 14;
  for (const s of [-1, 1]) {
    const Z = z + s * (w / 2 + 0.2);
    let prev: [number, number] | null = null;
    const pt = (x: number): [number, number] => {
      const [t0, t1] = towers;
      if (x >= t0 && x <= t1) {
        const u = (x - (t0 + t1) / 2) / ((t1 - t0) / 2);
        return [x, deck + 2.4 + (tower - deck - 2) * u * u];
      }
      const e = x < t0 ? Math.max(x0 + 8, t0 - (t1 - t0) * 0.52) : Math.min(x1 - 8, t1 + (t1 - t0) * 0.52);
      const u = Math.min(1, Math.max(0, (x - e) / ((x < t0 ? t0 : t1) - e)));
      return [x, yAt(e) + 1 + (tower - yAt(e) - 1) * u ** 1.5];
    };
    const e0 = Math.max(x0 + 8, towers[0] - (towers[1] - towers[0]) * 0.52);
    const e1 = Math.min(x1 - 8, towers[1] + (towers[1] - towers[0]) * 0.52);
    const xs: number[] = [];
    for (let i = 0; i <= seg; i++) xs.push(e0 + ((towers[0] - e0) * i) / seg);
    for (let i = 1; i <= seg * 2; i++) xs.push(towers[0] + ((towers[1] - towers[0]) * i) / (seg * 2));
    for (let i = 1; i <= seg; i++) xs.push(towers[1] + ((e1 - towers[1]) * i) / seg);
    for (const x of xs) {
      const p = pt(x);
      if (prev) b.beam([prev[0], prev[1], Z], [p[0], p[1], Z], 0.42, cab);
      const dy = yAt(x) + 0.8;
      if (p[1] - dy > 0.8) b.quad2([x - 0.07, dy, Z], [x + 0.07, dy, Z], [x + 0.07, p[1], Z], [x - 0.07, p[1], Z], cab);
      prev = p;
    }
  }
}
export function bridgeHeight(x: number, x0: number, x1: number, ramp: number, deck: number): number {
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = Math.min(1, Math.max(0, (x - x0) / ramp));
  const c = Math.min(1, Math.max(0, (x1 - x) / ramp));
  return 0.06 + deck * s(Math.min(a, c));
}

/** Steel cantilever bridge along x. */
export function trussBridge(b: B, x0: number, x1: number, z: number, w: number, deck: number, ramp: number, c: number) {
  const m = mat(c);
  const y = (x: number) => bridgeHeight(x, x0, x1, ramp, deck);
  const n = 32;
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n;
    const d = x0 + ((x1 - x0) * (i + 1)) / n;
    b.quad([a, y(a), z + w / 2], [d, y(d), z + w / 2], [d, y(d), z - w / 2], [a, y(a), z - w / 2], mat(0x86898c, { pat: PAT.ROAD, c2: 0xf3f2ec, cw: 7, ch: w, fx: 0.9 }), d - a, w);
    b.quad([a, y(a) - 1.4, z + w / 2 + 0.2], [d, y(d) - 1.4, z + w / 2 + 0.2], [d, y(d) + 0.8, z + w / 2 + 0.2], [a, y(a) + 0.8, z + w / 2 + 0.2], m);
  }
  const span = x1 - x0;
  const tw = [x0 + span * 0.3, x0 + span * 0.5, x0 + span * 0.7];
  const top = (x: number) => {
    let h = 5;
    for (const t of tw) h = Math.max(h, 19 - Math.abs(x - t) * 0.34);
    return deck + h;
  };
  const k = 34;
  const xa = x0 + span * 0.18;
  const xb = x0 + span * 0.82;
  for (const s of [-1, 1]) {
    const Z = z + s * (w / 2 + 0.3);
    for (let i = 0; i < k; i++) {
      const a = xa + ((xb - xa) * i) / k;
      const d = xa + ((xb - xa) * (i + 1)) / k;
      b.beam([a, top(a), Z], [d, top(d), Z], 0.6, m);
      b.beam([a, y(a), Z], [a, top(a), Z], 0.34, m);
      if (i % 2) b.beam([a, y(a), Z], [d, top(d), Z], 0.34, m);
      else b.beam([a, top(a), Z], [d, y(d), Z], 0.34, m);
    }
  }
  for (const t of tw) {
    for (const s of [-1, 1]) b.box(t - 1.2, -3, z + s * (w / 2 + 0.3) - 1.1, t + 1.2, top(t) + 2.6, z + s * (w / 2 + 0.3) + 1.1, m);
    b.box(t - 3, -3, z - w / 2 - 2.6, t + 3, 5, z + w / 2 + 2.6, mat(0xc4b79f, { pat: PAT.STONE, cw: 2.4, ch: 1.2 }));
  }
  for (let x = x0 + 14; x < x1 - 8; x += 18) {
    if (x > xa && x < xb) continue;
    if (y(x) > 3) b.box(x - 1.1, -2, z - w / 2 + 1, x + 1.1, y(x) - 1.2, z + w / 2 - 1, mat(0xc4b79f), { skip: 'tL' });
  }
}

export function ferrisWheel(b: B, x: number, z: number, r = 17) {
  const y = r + 3;
  const m = mat(0xf1efe8);
  const n = 20;
  for (const d of [-1.1, 1.1]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const c = ((i + 1) / n) * Math.PI * 2;
      b.beam([x + Math.cos(a) * r, y + Math.sin(a) * r, z + d], [x + Math.cos(c) * r, y + Math.sin(c) * r, z + d], 0.35, m);
      if (i % 2 === 0) b.beam([x, y, z + d], [x + Math.cos(a) * r, y + Math.sin(a) * r, z + d], 0.16, m);
    }
  }
  const cols = [0xd8483f, 0xf0b23c, 0x3f84c4, 0x4fa56a];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    b.cbox(x + Math.cos(a) * r, y + Math.sin(a) * r - 1.7, z, 1.5, 1.6, 1.7, mat(cols[i % 4]));
  }
  for (const d of [-2, 2]) for (const s of [-1, 1]) b.beam([x + s * 7, 0, z + d], [x, y, z + d], 0.7, mat(0x3f84c4));
}

export function stadium(b: B, x: number, z: number, r = 34) {
  const n = 28;
  const P = (i: number, k: number): P2 => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r * k, z + Math.sin(a) * r * k * 0.92];
  };
  const face = mat(0xe4dcc9, { pat: PAT.ARCH, c2: 0x5a6b78, cw: 5, ch: 14, fx: 0.6, fy: 0.7, lit: 0.8 });
  for (let i = 0; i < n; i++) {
    const gap = i >= 23 && i <= 26;
    const hh = gap ? 6 : 15;
    const a = P(i, 1);
    const c = P(i + 1, 1);
    const a2 = P(i, 0.66);
    const c2 = P(i + 1, 0.66);
    b.quad([c[0], 0, c[1]], [a[0], 0, a[1]], [a[0], hh, a[1]], [c[0], hh, c[1]], face);
    b.quad([a[0], hh, a[1]], [a2[0], 1.6, a2[1]], [c2[0], 1.6, c2[1]], [c[0], hh, c[1]], mat(i % 2 ? 0x3e6396 : 0x47709f, { pat: PAT.CORRUGATED, cw: 1.1 }));
    b.quad([a[0], hh, a[1]], [c[0], hh, c[1]], [c[0] * 1.004 - x * 0.004, hh + 0.9, c[1]], [a[0] * 1.004 - x * 0.004, hh + 0.9, a[1]], mat(0xf0ebde));
  }
  const f: P2[] = [];
  for (let i = 0; i < n; i++) f.push(P(i, 0.665));
  b.poly(f, 1.6, mat(0x7fbf4a, { pat: PAT.GRASS, fx: 1 }));
  b.poly([[x - 2, z + 16], [x - 13, z + 5], [x - 2, z - 6], [x + 9, z + 5]], 1.65, mat(0xc99a63));
  b.poly([[x - 2, z + 13], [x - 10, z + 5], [x - 2, z - 3], [x + 6, z + 5]], 1.7, mat(0x86c451));
  for (const [i, j] of [[-0.95, 0.2], [0.35, 0.9], [0.9, -0.3], [-0.3, -0.9]]) {
    const X = x + i * r;
    const Z = z + j * r * 0.92;
    b.cyl(X, Z, 0.5, 0, 28, 5, mat(0xd8dadb), null);
    b.box(X - 3, 27, Z - 0.4, X + 3, 30.4, Z + 0.4, mat(0xfdf6da, { em: 0.7 }));
  }
}

export function oculus(b: B, x: number, z: number) {
  const m = mat(0xf7f7f4);
  b.lathe(x, z, [[8, 0], [9.5, 3], [8, 7], [3, 10.4], [0.001, 11]], 18, mat(0xcfe0e6), { sx: 1.7 });
  for (let i = 0; i < 24; i++) {
    const t = (i / 23) * 2 - 1;
    const X = x + t * 15.6;
    const r = Math.sqrt(1 - t * t * 0.96);
    b.beam([X, 0, z + 9.4 * r], [X, 8.6 * r + 1.4, z + 4.6 * r], 0.5, m, 0.4);
    b.beam([X, 8.6 * r + 1.4, z + 4.6 * r], [X + t * 3, 12 + 9 * r, z - 7 * r - 3], 0.42, m, 0.12);
    b.beam([X, 8.6 * r + 1.4, z - 3 * r], [X + t * 3, 12 + 9 * r, z + 8 * r + 3], 0.42, m, 0.12);
  }
}

export function vessel(b: B, x: number, z: number) {
  for (let i = 0; i < 7; i++) {
    const r0 = 4 + i * 0.95;
    const y = i * 3;
    b.lathe(x, z, [[r0, y], [r0 + 0.95, y + 3]], 10, mat(0xc07a4a, { pat: PAT.CURTAIN, c2: 0xe2a26c, cw: 2, ch: 3, fx: 0.22, fy: 0.2 }));
    b.lathe(x, z, [[r0 + 1.1, y + 2.7], [r0 + 1.15, y + 3.1]], 10, mat(0xd99560));
  }
  b.disc(x, 21, z, 9.4, 10, mat(0x8d5a38));
}

/** Aircraft carrier museum on a Hudson pier. */
export function carrier(b: B, x: number, z: number) {
  const hull: P2[] = [[x + 34, z - 5], [x + 34, z + 5], [x - 26, z + 6], [x - 38, z], [x - 26, z - 6]];
  b.extrude(hull, -1, 6, mat(0x8b979e), { top: mat(0x6f7a80) });
  const deck: P2[] = [[x + 36, z - 7.6], [x + 36, z + 7.6], [x - 28, z + 7.6], [x - 38, z + 2], [x - 38, z - 2], [x - 28, z - 7]];
  b.extrude(deck, 6, 7.3, mat(0x7c878d), { top: mat(0x6b757b, { pat: PAT.ROOF, cw: 6 }) });
  b.box(x - 26, 7.32, z - 0.25, x + 30, 7.35, z + 0.25, mat(0xf2f2ee), { skip: 'lrLR' });
  b.box(x + 2, 7.3, z - 6.6, x + 13, 13, z - 3, mat(0x98a4aa, { pat: PAT.RIBBON, c2: 0x3f4d56, cw: 2, ch: 2.8, fy: 0.3 }), { top: mat(0xa7b1b6), skip: 'L' });
  b.box(x + 4, 13, z - 6, x + 10, 16.4, z - 3.4, mat(0x98a4aa), { skip: 'L' });
  mast(b, x + 7, 16.4, z - 4.6, 9);
  for (const [i, j, r] of [[-18, 3, 0.4], [-9, -3, 0.2], [-2, 4, 0.5], [18, 3.4, 0.3], [25, -2, 0.1]]) {
    b.at(x + i, 7.4, z + j, r + 1.2, () => {
      b.lathe(0, 0, [[0.001, 0]], 3, mat(0));
      slabX(b, [[-3, 0.6], [3.4, 0.7], [3.4, 0.9], [1, 1.5], [-3, 1.4]], -0.45, 0.45, mat(0xcfd6d9));
      b.extrude([[-2.6, -1.6], [2.6, -1.6], [0.4, 1], [-0.4, 1]], 0.95, 1.1, mat(0xbcc5c9));
    });
  }
}

export function controlTower(b: B, x: number, z: number) {
  b.lathe(x, z, [[3.4, 0], [2.1, 8], [1.9, 28], [3.8, 33]], 14, mat(0xe9e6de));
  b.cyl(x, z, 4.2, 33, 34, 14, mat(0xd5d2ca), null, 4.6);
  b.cyl(x, z, 4.4, 34, 38, 14, mat(0x4e7284, { pat: PAT.CURTAIN, c2: 0xeceae4, cw: 1.9, ch: 4, fx: 0.08, fy: 0.05, lit: 1 }), null, 5.3);
  b.cyl(x, z, 5.5, 38, 39.2, 14, mat(0xe9e6de));
  b.cyl(x, z, 2, 39.2, 41, 10, mat(0xd8433a));
  mast(b, x, 41, z, 7);
}

/** Terminal with a row of swooping roof shells. */
export function terminal(b: B, x0: number, x1: number, z0: number, z1: number) {
  const g = mat(0x6f97a6, { pat: PAT.CURTAIN, c2: 0xf0eee8, cw: 3, ch: 4.2, fx: 0.07, fy: 0.08, lit: 1, seed: 6 });
  walls(b, x0, z0, x1, z1, 0, 8.4, g);
  const n = Math.round((x1 - x0) / 17);
  const w = (x1 - x0) / n;
  const zc = (z0 + z1) / 2;
  const hd = (z1 - z0) / 2 + 3;
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * w;
    const k = 8;
    for (let j = 0; j < k; j++) {
      const a = Math.PI - (j / k) * Math.PI;
      const c = Math.PI - ((j + 1) / k) * Math.PI;
      const p: P2 = [cx + (Math.cos(a) * w) / 2, 8.2 + Math.sin(a) * 4.6];
      const q: P2 = [cx + (Math.cos(c) * w) / 2, 8.2 + Math.sin(c) * 4.6];
      b.quad([p[0], p[1], zc + hd], [q[0], q[1], zc + hd], [q[0], q[1], zc - hd], [p[0], p[1], zc - hd], mat(0xf5f3ec));
      b.quad([p[0], 8.2, z1 + 0.05], [q[0], 8.2, z1 + 0.05], [q[0], q[1], z1 + 0.05], [p[0], p[1], z1 + 0.05], { ...g, pat: PAT.FLAT, c: 0x7da5b3 });
      b.quad([p[0], p[1] - 0.6, zc + hd], [q[0], q[1] - 0.6, zc + hd], [q[0], q[1], zc + hd], [p[0], p[1], zc + hd], mat(0xe2dfd6));
    }
  }
  b.quad([x1, 8.2, z1], [x1, 8.2, z0], [x1, 8.4, z0], [x1, 8.4, z1], mat(0xf5f3ec));
}

export function hangar(b: B, x0: number, z0: number, x1: number, z1: number, c: number) {
  walls(b, x0, z0, x1, z1, 0, 9, mat(0xd9dcdb, { pat: PAT.CORRUGATED, cw: 1.2 }));
  const n = 8;
  const w = x1 - x0;
  for (let j = 0; j < n; j++) {
    const a = Math.PI - (j / n) * Math.PI;
    const q = Math.PI - ((j + 1) / n) * Math.PI;
    const X = (t: number) => x0 + w / 2 + (Math.cos(t) * w) / 2;
    const Y = (t: number) => 9 + Math.sin(t) * 6;
    b.quad([X(a), Y(a), z1 + 0.4], [X(q), Y(q), z1 + 0.4], [X(q), Y(q), z0], [X(a), Y(a), z0], mat(0xe7e9e7, { pat: PAT.CORRUGATED, cw: 1.4 }));
    b.quad([X(a), 9, z1 + 0.02], [X(q), 9, z1 + 0.02], [X(q), Y(q), z1 + 0.02], [X(a), Y(a), z1 + 0.02], mat(c));
  }
  b.box(x0 + 2, 0, z1, x1 - 2, 8.2, z1 + 0.1, mat(0xaeb8bc, { pat: PAT.CORRUGATED, cw: 2.4 }), { skip: 'tbLR' });
}

export function containerPort(b: B, x: number, z: number, seed = 3) {
  const r = rngFrom(seed);
  const cols = [0xc2483c, 0x2f6ca0, 0x3f8a62, 0xd99a33, 0x8a4a3a, 0x5d7f8c, 0xe2ded2];
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) {
      const h = 1 + Math.floor(r() * 4);
      for (let k = 0; k < h; k++) b.box(x + i * 7, k * 2.6, z + j * 6.5, x + i * 7 + 6.2, k * 2.6 + 2.5, z + j * 6.5 + 2.5, mat(cols[Math.floor(r() * 7)], { pat: PAT.CORRUGATED, cw: 0.6 }), { skip: 'L' });
    }
  const m = mat(0xd4573c);
  for (const o of [0, 26]) {
    for (const [i, j] of [[0, 0], [8, 0], [0, 8], [8, 8]]) b.box(x + 4 + o + i, 0, z - 14 + j, x + 5 + o + i, 20, z - 13 + j, m, { skip: 'L' });
    b.box(x + 4 + o, 19, z - 26, x + 13 + o, 20.6, z + 4, m, { skip: 'L' });
    b.beam([x + 8.5 + o, 30, z - 8], [x + 8.5 + o, 20, z - 25], 0.4, m);
    b.beam([x + 8.5 + o, 30, z - 8], [x + 8.5 + o, 20, z + 3], 0.4, m);
    b.beam([x + 8.5 + o, 20, z - 8], [x + 8.5 + o, 30, z - 8], 0.8, m);
  }
}
