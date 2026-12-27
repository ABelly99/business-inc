/** Geometry for the places companies run: shopfronts, hotels, taxi depots, offices. Rebuilt when ownership changes. */
import { type Mat, MeshBuilder, mat, PAT, shade } from '../gfx/mesh';
import { awning, band, flatRoof, FL, garden2, hvac, mast, rngFrom, walls } from '../gfx/models/buildings';
import type { BuildingInfo } from './build';
import { blockRect, blockRectB, SITE } from './grid';

export type Industry = 'coffee' | 'hotel' | 'taxi' | 'airline';
export interface UnitLook {
  site: string;
  industry: Industry | 'hq';
  color: number;
  ink: number;
  logo: number;
  /** 1..5 */
  level: number;
  size: number;
  /** construction progress, 1 = open */
  progress: number;
  mine: boolean;
}

const C = Math.SQRT1_2;
const logoM = (bg: number, ink: number, slot: number, s: number): Mat => mat(bg, { pat: PAT.LOGO, c2: ink, cw: s, ch: s, seed: slot });

/** Round logo sign that faces the viewer. */
function disc(b: MeshBuilder, x: number, y: number, z: number, r: number, bg: number, ink: number, slot: number) {
  const n = 24;
  const f: [number, number, number] = [C, 0, C];
  const P = (a: number, k: number, d: number): [number, number, number] => [x + Math.cos(a) * r * k * C + f[0] * d, y + Math.sin(a) * r * k, z - Math.cos(a) * r * k * C + f[2] * d];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = ((i + 1) / n) * Math.PI * 2;
    b.tri([x + f[0] * 0.12, y, z + f[2] * 0.12], P(a, 1, 0.12), P(c, 1, 0.12), mat(bg, { em: 0.18 }));
    b.quad(P(a, 1, 0.12), P(a, 1.1, 0.1), P(c, 1.1, 0.1), P(c, 1, 0.12), mat(ink));
    b.quad(P(c, 1.1, 0.1), P(a, 1.1, 0.1), P(a, 1.1, -0.25), P(c, 1.1, -0.25), mat(shade(bg, 0.7)));
  }
  const s = r * 0.7;
  const q = 0.16;
  b.quad([x - s * C + q, y - s, z + s * C + q], [x + s * C + q, y - s, z - s * C + q], [x + s * C + q, y + s, z - s * C + q], [x - s * C + q, y + s, z + s * C + q], logoM(bg, ink, slot, s * 2));
}

function parasol(b: MeshBuilder, x: number, z: number, c: number, c2: number) {
  b.cbox(x, 0.35, z, 0.08, 2.5, 0.08, mat(0xe9e6de), { skip: 'tL' });
  b.lathe(x, z, [[1.25, 2.35], [0.02, 3.1]], 8, mat(c, { pat: PAT.STRIPES, c2, cw: 1 }));
  b.cyl(x, z, 0.5, 1.02, 1.1, 8, mat(0xf3efe6));
  for (const [i, j] of [[-0.9, 0.2], [0.85, 0.35], [0.1, -0.9]]) b.cbox(x + i, 0.35, z + j, 0.42, 0.5, 0.42, mat(0xc99a6a), { skip: 'L' });
}

function cafe(b: MeshBuilder, u: UnitLook, B: BuildingInfo) {
  const x1 = B.x1;
  const z1 = B.z1;
  const w = Math.min(B.x1 - B.x0 - 0.4, 8.4 + u.level * 0.7);
  const d = Math.min(B.z1 - B.z0 - 0.4, 7 + u.level * 0.6);
  const o = 0.16;
  const fr = u.level >= 4 ? 0x2c2a2a : u.level >= 2 ? 0x4a3a30 : 0x6a5a4c;
  const g = mat(0x6d8790, { pat: PAT.CURTAIN, c2: fr, cw: 1.9, ch: 3.1, fx: 0.12, fy: 0.1, lit: 1, seed: 3 });
  b.box(x1 - w, 0.35, z1, x1 + o, 3.5, z1 + o, g, { skip: 'tL', right: mat(fr) });
  b.box(x1, 0.35, z1 - d, x1 + o, 3.5, z1, g, { skip: 'tlL' });
  // fascia
  b.box(x1 - w, 3.45, z1 - 0.1, x1 + 0.42, 4.75, z1 + 0.42, mat(u.color), { skip: 'L' });
  b.box(x1 - 0.1, 3.45, z1 - d, x1 + 0.42, 4.75, z1 + 0.42, mat(u.color), { skip: 'Ll' });
  b.quad([x1 - w * 0.62, 3.58, z1 + 0.44], [x1 - w * 0.62 + 1.05, 3.58, z1 + 0.44], [x1 - w * 0.62 + 1.05, 4.63, z1 + 0.44], [x1 - w * 0.62, 4.63, z1 + 0.44], logoM(u.color, u.ink, u.logo, 1.05));
  b.box(x1 - w * 0.62 + 1.4, 3.92, z1 + 0.42, x1 - w * 0.62 + 4.2, 4.3, z1 + 0.45, mat(u.ink), { skip: 'L' });
  b.quad([x1 + 0.44, 3.58, z1 - d * 0.34], [x1 + 0.44, 3.58, z1 - d * 0.34 - 1.05], [x1 + 0.44, 4.63, z1 - d * 0.34 - 1.05], [x1 + 0.44, 4.63, z1 - d * 0.34], logoM(u.color, u.ink, u.logo, 1.05));
  b.box(x1 + 0.42, 3.92, z1 - d * 0.34 - 4, x1 + 0.45, 4.3, z1 - d * 0.34 - 1.4, mat(u.ink), { skip: 'L' });
  awning(b, x1 - w + 0.2, z1 + 0.16, x1 - 0.1, 2.75, u.color, 'z', true, 1.7);
  awning(b, z1 - d + 0.2, x1 + 0.16, z1 - 0.1, 2.75, u.color, 'x', true, 1.4);
  disc(b, x1 + 0.6, 6.9, z1 + 0.6, 1.35, u.color, u.ink, u.logo);
  b.cbox(x1 + 0.2, 6.7, z1 + 0.2, 0.7, 0.2, 0.7, mat(0x3b3f45));
  if (u.level >= 2) parasol(b, x1 - w + 1.6, z1 + 1.95, u.color, 0xf8f4ea);
  if (u.level >= 3) parasol(b, x1 - w + 4.6, z1 + 1.95, u.color, 0xf8f4ea);
  for (const k of [0.4, w - 0.6]) {
    b.cbox(x1 - k, 0.35, z1 + 0.75, 0.6, 0.5, 0.6, mat(0x7a5a43), { skip: 'L' });
    b.blob(x1 - k, 1.1, z1 + 0.75, 0.38, 0.42, 0.38, 6, 4, mat(0x6fa14e));
  }
}

export function lotRect(site: string): [number, number, number, number] {
  const s = SITE[site];
  const [i, j, k] = s.block!;
  const [X0, , , Z1] = k ? blockRectB(i, j) : blockRect(i, j);
  return [X0, Z1 - 15.2, X0 + (s.kind === 'garage' ? 24 : 20.5), Z1];
}

function crane(b: MeshBuilder, x: number, z: number, h: number) {
  const m = mat(0xe8b62f);
  for (const [i, j] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) b.box(x + i - 0.12, 0, z + j - 0.12, x + i + 0.12, h, z + j + 0.12, m, { skip: 'tL' });
  for (let y = 1; y < h - 2; y += 2.4) {
    b.beam([x - 0.6, y, z + 0.6], [x + 0.6, y + 2.4, z + 0.6], 0.12, m);
    b.beam([x + 0.6, y, z + 0.6], [x + 0.6, y + 2.4, z - 0.6], 0.12, m);
  }
  b.cbox(x, h, z, 1.7, 1.9, 1.7, mat(0xf2efe6), { left: mat(0x55707c), skip: 'L' });
  b.box(x - 5.5, h + 1.9, z - 0.4, x + 15, h + 2.6, z + 0.4, m, { skip: 'L' });
  b.beam([x, h + 5.4, z], [x + 13, h + 2.6, z], 0.13, m);
  b.beam([x, h + 5.4, z], [x - 5, h + 2.6, z], 0.13, m);
  b.beam([x, h + 1.9, z], [x, h + 5.4, z], 0.5, m, 0.2);
  b.cbox(x - 4.6, h + 0.6, z, 1.6, 1.5, 1.2, mat(0x8d9296));
  b.beam([x + 10, h + 1.9, z], [x + 10, h - 6, z], 0.07, mat(0x3c4146));
  b.cbox(x + 10, h - 7, z, 2.2, 0.9, 0.8, mat(0xb5654c));
}

function hoarding(b: MeshBuilder, x0: number, z0: number, x1: number, z1: number, u: UnitLook) {
  b.box(x0, 0.35, z1 - 0.2, x1, 2.6, z1, mat(u.color), { skip: 'L' });
  b.box(x1 - 0.2, 0.35, z0, x1, 2.6, z1, mat(u.color), { skip: 'L' });
  b.box(x0, 2.3, z1 - 0.05, x1, 2.6, z1 + 0.03, mat(0xf2c23c, { pat: PAT.HAZARD, c2: 0x2b2b2b, cw: 1 }), { skip: 'L' });
  b.box(x1 - 0.05, 2.3, z0, x1 + 0.03, 2.6, z1, mat(0xf2c23c, { pat: PAT.HAZARD, c2: 0x2b2b2b, cw: 1 }), { skip: 'L' });
  for (let x = x0 + 3; x < x1 - 2; x += 5) b.quad([x, 0.8, z1 + 0.02], [x + 1.3, 0.8, z1 + 0.02], [x + 1.3, 2.1, z1 + 0.02], [x, 2.1, z1 + 0.02], logoM(u.color, u.ink, u.logo, 1.3));
}

export function hotelFloors(rooms: number) {
  return Math.max(4, Math.min(15, Math.round(rooms / 8) + 1));
}
function hotel(b: MeshBuilder, u: UnitLook) {
  const [x0, z0, x1, z1] = lotRect(u.site);
  const [X0, Z0, X1, Z1] = [x0 + 0.6, z0 + 0.6, x1 - 0.8, z1 - 1.6];
  const f = hotelFloors(u.size);
  const r = rngFrom(u.site.length * 7 + u.size);
  const st = u.level;
  const G = 5;
  const H = G + (f - 1) * FL;
  if (u.progress < 1) {
    const done = Math.floor(u.progress * f);
    b.box(x0, 0.35, z0, x1, 0.5, z1, mat(0xc7a97f), { skip: 'L' });
    const con = mat(0xc9c5bc);
    for (let i = 0; i <= done; i++) {
      const y = i === 0 ? 0.5 : G + (i - 1) * FL;
      b.box(X0, y, Z0, X1, y + 0.4, Z1, con, { skip: 'L' });
      if (i < done || u.progress * f - done > 0.4) {
        const h = i === 0 ? G : FL;
        for (let k = 0; k <= 4; k++) {
          const X = X0 + 0.4 + (k * (X1 - X0 - 0.8)) / 4;
          b.box(X - 0.3, y, Z1 - 0.7, X + 0.3, y + h, Z1 - 0.1, con, { skip: 'tL' });
          b.box(X - 0.3, y, Z0 + 0.2, X + 0.3, y + h, Z0 + 0.8, con, { skip: 'tL' });
        }
        for (let k = 0; k <= 2; k++) b.box(X1 - 0.7, y, Z0 + 0.4 + k * 5.4, X1 - 0.1, y + h, Z0 + 1 + k * 5.4, con, { skip: 'tL' });
        if (i < done - 1) walls(b, X0 + 0.3, Z0 + 0.3, X1 - 0.3, Z1 - 0.3, y + 0.4, y + h, mat(0xd9cfa8, { pat: PAT.WIN, c2: 0x6b665a, cw: 3, ch: h, fx: 0.5, fy: 0.5 }));
      }
    }
    crane(b, X1 - 3, Z0 + 2.4, Math.max(16, H * 0.8 + 9));
    hoarding(b, x0, z0, x1, z1, u);
    return;
  }
  const wall = [0xc98a6a, 0xd9c9a8, 0xe6dfd0, 0xefe7d6, 0xf3eee2][st - 1];
  const g = [0x4f6470, 0x4f6470, 0x557080, 0x4a6b78, 0x3f5f6c][st - 1];
  const base = st >= 4 ? 0xe2d3b4 : shade(wall, 0.88);
  b.box(x0, 0.35, z0, x1, 0.42, z1, mat(0xd3cbbb, { pat: PAT.PAVEMENT, cw: 1.2, ch: 1.2 }), { skip: 'L' });
  walls(b, X0, Z0, X1, Z1, 0.35, G, mat(base, { pat: PAT.CURTAIN, c2: shade(base, 0.8), cw: 2.6, ch: G - 0.35, fx: 0.5, fy: 0.16, lit: 1 }), mat(base, { pat: PAT.ARCH, c2: 0x5f7a86, cw: 3, ch: G - 0.35, fx: 0.6, fy: 0.7, lit: 1 }));
  walls(b, X0 + 1, Z1 - 0.06, X1 - 1, Z1 + 0.02, 0.7, G - 0.8, mat(0xffdf9e, { pat: PAT.CURTAIN, c2: base, cw: 2.6, ch: G - 1.5, fx: 0.24, fy: 0.05, lit: 1 }));
  const wm = mat(wall, { pat: st >= 3 ? PAT.BALCONY : PAT.WIN, c2: g, cw: st >= 4 ? 3.2 : 2.5, ch: FL, fx: 0.58, fy: 0.6, seed: 5, lit: 0.66 });
  walls(b, X0, Z0, X1, Z1, G, H, wm, { ...wm, pat: PAT.WIN });
  band(b, X0, Z0, X1, Z1, G - 0.3, 0.6, 0.25, mat(shade(wall, 1.08)));
  if (st >= 4) {
    // copper mansard with dormers
    b.hip(X0 - 0.3, Z0, X1 + 0.3, Z1 + 0.3, H, 4.4, 1.8, 1.8, mat(0x76a895), mat(0x9fc0b0));
    band(b, X0, Z0, X1, Z1, H - 0.4, 0.7, 0.5, mat(shade(wall, 1.08)));
    for (let i = 0; i < 4; i++) b.box(X0 + 2 + i * 4.4, H + 0.3, Z1 - 1.5, X0 + 3.8 + i * 4.4, H + 3, Z1 + 0.1, mat(shade(wall, 1.05), { pat: PAT.WIN, c2: g, cw: 1.8, ch: 2.7, fx: 0.5, fy: 0.6, lit: 0.9 }), { skip: 'L', top: mat(0x5f8f7d) });
    if (st === 5) for (const k of [X0 + 1, X1 - 1]) b.lathe(k, Z1 - 1, [[1.7, H], [1.7, H + 5], [2, H + 5.3], [0.05, H + 9]], 10, mat(0xd9b35a));
  } else {
    flatRoof(b, X0, Z0, X1, Z1, H, mat(shade(wall, 1.05)), mat(0xd6d1c7, { pat: PAT.ROOF, cw: 3 }), 1);
    if (st === 3) {
      // roof pool
      b.box(X0 + 2, H, Z1 - 7, X0 + 11, H + 0.8, Z1 - 2, mat(0xefe9dc), { top: mat(0x58c4d6, { pat: PAT.TILES, cw: 0.5, ch: 0.5, c2: 0x6fd2e2, fx: 0.5 }), skip: 'L' });
      for (let i = 0; i < 3; i++) b.cbox(X0 + 12.6 + i * 1.6, H, Z1 - 4, 0.8, 0.45, 1.9, mat(0xf6f2e8), { skip: 'L' });
    } else hvac(b, X0 + 5, H, Z0 + 5, 1.2);
    hvac(b, X1 - 5, H, Z0 + 4, 1.2);
  }
  // entrance canopy, flags and carpet
  const cx = (X0 + X1) / 2;
  b.box(cx - 2.6, 3.6, Z1, cx + 2.6, 4.2, Z1 + 2.9, mat(u.color), { skip: 'L' });
  b.box(cx - 2.6, 3.52, Z1, cx + 2.6, 3.6, Z1 + 2.9, mat(0xffe2a0, { em: 0.8 }), { skip: 'tL', bottom: true });
  for (const k of [-2.3, 2.3]) b.cyl(cx + k, Z1 + 2.6, 0.13, 0.4, 3.6, 6, mat(0xd9b35a), null);
  b.quad([cx - 1, 0.45, Z1 + 3], [cx + 1, 0.45, Z1 + 3], [cx + 1, 0.45, Z1], [cx - 1, 0.45, Z1], mat(u.color));
  for (const k of [-5.6, -4.2, 4.2, 5.6]) {
    b.beam([cx + k, G + 0.2, Z1], [cx + k, G + 2.4, Z1 + 1.3], 0.1, mat(0xd9b35a));
    b.quad2([cx + k, G + 0.6, Z1 + 1.2], [cx + k + 1.1, G + 0.6, Z1 + 1.2], [cx + k + 1.1, G + 2.2, Z1 + 1.2], [cx + k, G + 2.2, Z1 + 1.2], mat(u.color));
  }
  // vertical blade sign with the logo, plus one on the roof
  b.box(X1 + 0.1, G + 1, Z1 - 2.2, X1 + 0.7, G + 1 + st * 1.4 + 5, Z1 - 0.4, mat(u.color, { em: 0.12 }), { skip: 'L' });
  b.quad([X1 + 0.72, G + 1.3, Z1 - 0.6], [X1 + 0.72, G + 1.3, Z1 - 2], [X1 + 0.72, G + 2.7, Z1 - 2], [X1 + 0.72, G + 2.7, Z1 - 0.6], logoM(u.color, u.ink, u.logo, 1.4));
  for (let i = 0; i < 4 + st; i++) b.box(X1 + 0.7, G + 3.4 + i * 0.95, Z1 - 1.7, X1 + 0.75, G + 3.95 + i * 0.95, Z1 - 0.9, mat(u.ink, { em: 0.4 }), { skip: 'L' });
  const ry = st >= 4 ? H + 7.2 : H + 4.2;
  disc(b, X0 + 4, ry, Z1 - 3, 2.6, u.color, u.ink, u.logo);
  b.cbox(X0 + 3.4, st >= 4 ? H + 4 : H, Z1 - 3.6, 0.3, 2.6, 0.3, mat(0x4b5157));
  void r;
}

function depot(b: MeshBuilder, u: UnitLook) {
  const [x0, z0, x1, z1] = lotRect(u.site);
  const [X0, Z0, X1, Z1] = [x0 + 0.4, z0 + 0.4, x1 - 1, z1 - 4.2];
  b.box(x0, 0.35, z0, x1, 0.42, z1, mat(0x9ea1a3, { pat: PAT.PAVEMENT, cw: 3, ch: 3 }), { skip: 'L' });
  if (u.progress < 1) {
    walls(b, X0, Z0, X1, Z1, 0.35, 6, mat(0xbab5aa));
    b.quad([X0, 6, Z1], [X1, 6, Z1], [X1, 6, Z0], [X0, 6, Z0], mat(0xc9c5bc));
    hoarding(b, x0, z0, x1, z1, u);
    return;
  }
  const two = u.size > 18;
  const h = two ? 10.5 : 6.4;
  const w = mat(0xe7e5df, { pat: PAT.CORRUGATED, cw: 0.9 });
  walls(b, X0, Z0, X1, Z1, 0.35, h, w);
  b.box(X0 - 0.1, 5, Z0, X1 + 0.14, 6.3, Z1 + 0.14, mat(u.color), { skip: 'L' });
  if (two) walls(b, X0, Z0, X1 + 0.02, Z1 + 0.02, 6.9, 9.6, mat(0xe7e5df, { pat: PAT.RIBBON, c2: 0x55707c, cw: 2.4, ch: 2.7, fy: 0.55, lit: 0.8 }));
  flatRoof(b, X0, Z0, X1, Z1, h, mat(0xf1efe9), mat(0xb9bcbd, { pat: PAT.ROOF, cw: 4 }), 0.8);
  const n = 3;
  const dw = (X1 - X0 - 2.4) / n;
  for (let i = 0; i < n; i++) {
    const a = X0 + 0.8 + i * (dw + 0.4);
    b.box(a, 0.4, Z1, a + dw, 4.4, Z1 + 0.05, mat(i === 1 ? 0x3b4248 : 0xaeb6ba, i === 1 ? {} : { pat: PAT.CORRUGATED, cw: 5 }), { skip: 'tL' });
    if (i === 1) b.box(a + 0.3, 3.5, Z1 + 0.05, a + dw - 0.3, 3.7, Z1 + 0.08, mat(0xffe2a0, { em: 0.9 }), { skip: 'L' });
  }
  // stop lines, chargers, logo on posts
  for (let i = 0; i < 5; i++) b.box(x0 + 1.6 + i * 4.4, 0.42, Z1 + 0.6, x0 + 1.8 + i * 4.4, 0.45, z1 - 0.4, mat(0xf2efe6), { skip: 'L' });
  for (let i = 0; i < 2 + u.level; i++) {
    b.cbox(X1 + 0.5, 0.42, Z0 + 2 + i * 2, 0.5, 1.7, 0.6, mat(0xf4f4f0), { skip: 'L' });
    b.cbox(X1 + 0.78, 1.2, Z0 + 2 + i * 2, 0.05, 0.5, 0.4, mat(0x4fd08a, { em: 0.9 }), { skip: 'L' });
  }
  hvac(b, X0 + 4, h, Z0 + 3, 1.1);
  disc(b, X0 + 5, h + 4, Z1 - 1.6, 2.5, u.color, u.ink, u.logo);
  b.cbox(X0 + 4.6, h, Z1 - 2, 0.3, 2.2, 0.3, mat(0x4b5157));
  // giant roof light
  b.cbox(X1 - 5.4, h + 0.8, Z1 - 3, 6.2, 2.3, 2.2, mat(0xffeeb4, { em: 0.55 }));
  b.cbox(X1 - 5.4, h + 1.35, Z1 - 1.88, 4.6, 1.2, 0.04, mat(0x26282b), { skip: 'L' });
}

function officeSign(b: MeshBuilder, u: UnitLook, B: BuildingInfo, top: number) {
  const x = (B.x0 + B.x1) / 2;
  const z = (B.z0 + B.z1) / 2;
  const r = 3 + u.level * 0.55;
  disc(b, x + 1, top + r + 1.2, z + 1, r, u.color, u.ink, u.logo);
  for (const k of [-0.6, 0.6]) b.cbox(x + k * r, top - 1.6, z - k * r, 0.35, 3.4, 0.35, mat(0x4b5157));
  // two illuminated floors in the company colour
  const y = Math.max(8, top - 14);
  b.box(B.x0, y, B.z0, B.x1 + 0.3, y + 1, B.z1 + 0.3, mat(u.color, { em: 0.25 }), { skip: 'L' });
}

/** Lots that nobody uses yet. */
export function vacant(b: MeshBuilder, site: string) {
  const [x0, z0, x1, z1] = lotRect(site);
  const garage = SITE[site].kind === 'garage';
  if (garage) {
    const [X0, Z0, X1, Z1] = [x0 + 0.4, z0 + 0.4, x1 - 1, z1 - 4.2];
    b.box(x0, 0.35, z0, x1, 0.42, z1, mat(0x9c9b98, { pat: PAT.PAVEMENT, cw: 3, ch: 3 }), { skip: 'L' });
    walls(b, X0, Z0, X1, Z1, 0.35, 6.2, mat(0xa9715c, { pat: PAT.WIN, c2: 0x4a565e, cw: 4, ch: 5.8, fx: 0.5, fy: 0.26 }));
    flatRoof(b, X0, Z0, X1, Z1, 6.2, mat(0xc9bda6), mat(0xa9a59c, { pat: PAT.ROOF, cw: 3 }), 0.7);
    for (let i = 0; i < 3; i++) b.box(X0 + 1 + i * 7.2, 0.4, Z1, X0 + 6.6 + i * 7.2, 4.4, Z1 + 0.05, mat(0x8f979b, { pat: PAT.CORRUGATED, cw: 5 }), { skip: 'tL' });
  } else {
    b.box(x0, 0.35, z0, x1, 0.44, z1, mat(0xcdb48c), { skip: 'L' });
    garden2(b, x0 + 1, z0 + 1, x0 + 9, z0 + 7, 0.4);
    const m = mat(0xb9bdbf, { pat: PAT.CORRUGATED, cw: 0.5 });
    b.box(x0, 0.4, z1 - 0.12, x1, 2, z1, m, { skip: 'L' });
    b.box(x1 - 0.12, 0.4, z0, x1, 2, z1, m, { skip: 'L' });
    b.cbox(x0 + 13, 0.4, z0 + 8, 3.4, 1.3, 2.6, mat(0xa9855c));
  }
  // agent's board
  b.cbox(x0 + 3.2, 0.4, z1 - 0.7, 0.16, 3.4, 0.16, mat(0xf4f2ec));
  b.cbox(x0 + 6, 0.4, z1 - 0.7, 0.16, 3.4, 0.16, mat(0xf4f2ec));
  b.box(x0 + 3, 2.1, z1 - 0.62, x0 + 6.2, 4, z1 - 0.5, mat(garage ? 0xc8473c : 0x2f6fb3), { skip: 'L' });
  b.box(x0 + 3.4, 3.1, z1 - 0.5, x0 + 5.8, 3.5, z1 - 0.48, mat(0xffffff), { skip: 'L' });
  b.box(x0 + 3.4, 2.5, z1 - 0.5, x0 + 5.2, 2.8, z1 - 0.48, mat(0xffffff), { skip: 'L' });
}

export function buildUnits(units: UnitLook[], info: Map<number, BuildingInfo>, siteBuilding: Record<string, number>, siteTop: Record<string, number>, allLots: string[]): MeshBuilder {
  const b = new MeshBuilder();
  const used = new Set(units.map((u) => u.site));
  for (const s of allLots) if (!used.has(s)) vacant(b, s);
  for (const u of units) {
    const B = info.get(siteBuilding[u.site] ?? -1);
    b.bld = B?.id ?? 0;
    if (u.industry === 'coffee' && B) cafe(b, u, B);
    else if (u.industry === 'hq' && B) officeSign(b, u, B, siteTop[u.site] ?? B.h);
    b.bld = 0;
    if (u.industry === 'hotel') hotel(b, u);
    else if (u.industry === 'taxi') depot(b, u);
  }
  void mast;
  return b;
}
