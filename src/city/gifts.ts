/** What the player gives to New York stands in the streets for good. */
import { type Mat, type MeshBuilder, mat, PAT, type P2, shade } from '../gfx/mesh';
import { band, flatRoof, FL, hvac, rngFrom, walls } from '../gfx/models/buildings';

export interface GiftPlace {
  /** centre, and how high things reach (for effects) */
  x: number;
  z: number;
  top: number;
  /** buildings that make room */
  out?: number[];
  /** no trees within this distance */
  clear?: number;
  /** people who enjoy it: centre, spread and pace */
  crowd?: { x: number; z: number; rx: number; rz: number; n: number; v: number }[];
}
export const GIFTS: Record<string, GiftPlace> = {
  court: { x: 327, z: -475, top: 10, out: [54, 55, 57, 58], crowd: [{ x: 327, z: -482.8, rx: 10, rz: 4.6, n: 7, v: 1.5 }, { x: 327, z: -466.8, rx: 10, rz: 4.6, n: 6, v: 1.3 }] },
  garden: { x: 329, z: 383, top: 7, out: [397, 398], crowd: [{ x: 328, z: 383, rx: 9, rz: 5, n: 5, v: 0.22 }] },
  music: { x: 157, z: -344, top: 12, clear: 16.5, crowd: [{ x: 162.4, z: -338.6, rx: 7.4, rz: 7.4, n: 16, v: 0.05 }] },
  library: { x: 174, z: 233, top: 19, out: [318, 319], crowd: [{ x: 174, z: 244.4, rx: 9, rz: 1.1, n: 6, v: 0.3 }] },
  ferry: { x: 341, z: 585, top: 14, crowd: [{ x: 330, z: 597.4, rx: 8, rz: 1.3, n: 9, v: 0.25 }] },
  hospital: { x: 327, z: -316, top: 30, out: [105, 106], crowd: [{ x: 336, z: -306.4, rx: 5, rz: 1.2, n: 4, v: 0.3 }] },
  stadium: { x: 114, z: 74, top: 30 },
};
/** Atlas slots that belong to the city itself. */
export const NAME_SLOT = 24;
export const HEART_SLOT = 25;

const C = Math.SQRT1_2;
const W = 0xf6f3ec;
const sign = (bg: number, ink: number, slot: number, w: number, h: number, em = 0): Mat => mat(bg, { pat: PAT.LOGO, c2: ink, cw: w, ch: h, seed: slot, em });

function tree(b: MeshBuilder, x: number, z: number, s: number, c: number) {
  b.cyl(x, z, 0.24 * s, 0.35, 2.2 * s, 5, mat(0x7a5a43), null);
  b.blob(x, 3.6 * s, z, 1.9 * s, 1.8 * s, 1.9 * s, 8, 5, mat(c)).blob(x + 0.8 * s, 2.9 * s, z + 0.7 * s, 1.2 * s, 1.1 * s, 1.2 * s, 7, 4, mat(shade(c, 0.9)));
}
function bench(b: MeshBuilder, x: number, z: number, rot: number) {
  b.at(x, 0.36, z, rot, () => {
    b.cbox(0, 0.35, 0, 2, 0.12, 0.6, mat(0xb98550)).cbox(0, 0.4, -0.34, 2, 0.55, 0.1, mat(0xb98550));
    for (const k of [-0.8, 0.8]) b.cbox(k, 0, 0, 0.12, 0.4, 0.5, mat(0x4b5157), { skip: 't' });
  });
}
const lamp = (b: MeshBuilder, x: number, z: number, h: number, dx: number, dz: number) => {
  b.cyl(x, z, 0.14, 0.3, h, 6, mat(0x50585e), null).beam([x, h, z], [x + dx, h + 0.3, z + dz], 0.18, mat(0x50585e));
  b.cbox(x + dx, h + 0.05, z + dz, 1.5, 0.45, 1.1, mat(0xfff6da, { em: 0.85 }), { bottom: true });
};

function court(b: MeshBuilder) {
  const [x0, z0, x1, z1] = [313, -491, 341.4, -459];
  b.box(x0, 0.3, z0, x1, 0.42, z1, mat(0x8f9498), { skip: 'L' });
  const line = mat(0xfaf6ea);
  const one = (za: number, zb: number, floor: number, key: number, spot: number) => {
    const [xa, xb] = [x0 + 1.1, x1 - 1.1];
    const zc = (za + zb) / 2;
    const xc = (xa + xb) / 2;
    const y = 0.44;
    b.quad([xa, y, zb], [xb, y, zb], [xb, y, za], [xa, y, za], mat(floor));
    // the mural under the players
    b.disc(xc - 5.6, y + 0.012, zc + 0.6, 5.2, 24, mat(shade(floor, 1.14))).disc(xc + 6.6, y + 0.014, zc - 1, 4.4, 24, mat(spot)).disc(xc + 6.6, y + 0.02, zc - 1, 2.5, 22, mat(shade(spot, 1.2)));
    for (const s of [-1, 1]) {
      const e = s < 0 ? xa : xb;
      const q = (u: number) => e - s * u;
      const box = (u0: number, u1: number, v0: number, v1: number, h: number, m: Mat) => b.quad([Math.min(q(u0), q(u1)), h, zc + v1], [Math.max(q(u0), q(u1)), h, zc + v1], [Math.max(q(u0), q(u1)), h, zc + v0], [Math.min(q(u0), q(u1)), h, zc + v0], m);
      box(0, 5.6, -2.4, 2.4, y + 0.03, mat(key));
      box(5.6, 5.8, -2.4, 2.4, y + 0.04, line);
      for (const v of [-2.5, 2.3]) box(0, 5.8, v, v + 0.2, y + 0.04, line);
      // three point line
      for (let i = 0; i < 14; i++) {
        const [a, c] = [(i / 14 - 0.5) * 2.9, ((i + 1) / 14 - 0.5) * 2.9];
        const p = (t: number, r: number): [number, number, number] => [q(1.4 + Math.cos(t) * r), y + 0.035, zc + Math.sin(t) * Math.min(r, 6.1)];
        if (s < 0) b.quad(p(a, 6.4), p(a, 6.6), p(c, 6.6), p(c, 6.4), line);
        else b.quad(p(c, 6.4), p(c, 6.6), p(a, 6.6), p(a, 6.4), line);
      }
      // hoop
      b.beam([q(-0.5), 0.4, zc], [q(-0.5), 3.4, zc], 0.22, mat(0x3a4046)).beam([q(-0.5), 3.4, zc], [q(1), 3.8, zc], 0.18, mat(0x3a4046));
      b.cbox(q(1.05), 3.2, zc, 0.14, 1.5, 2.3, mat(W)).cbox(q(1.15), 3.45, zc, 0.06, 0.7, 0.9, mat(0xe0553d));
      b.push().translate(q(1.62), 3.45, zc);
      b.lathe(0, 0, [[0.42, 0], [0.5, 0], [0.5, 0.1], [0.42, 0.1], [0.42, 0]], 12, mat(0xf07d32)).cyl(0, 0, 0.4, -0.6, 0, 8, mat(0xfaf6ea), null, 0.28);
      b.pop();
    }
    b.box(xc - 0.1, y, za, xc + 0.1, y + 0.03, zb, line, { skip: 'L' });
    b.lathe(xc, zc, [[1.9, y + 0.03], [2.1, y + 0.035]], 24, line);
    for (const [a, c, d, e] of [[xa, za, xb, za + 0.2], [xa, zb - 0.2, xb, zb], [xa, za, xa + 0.2, zb], [xb - 0.2, za, xb, zb]]) b.quad([a, y + 0.03, e], [d, y + 0.03, e], [d, y + 0.03, c], [a, y + 0.03, c], line);
  };
  one(-489.8, -475.8, 0x2f8f8a, 0xe8744a, 0xf2b63d);
  one(-474.2, -460.2, 0x4b5fa8, 0xf2b63d, 0xe45f6b);
  // fence: posts and rails, open on the corner
  const steel = mat(0x59636a);
  const rail = (a: [number, number], c: [number, number]) => {
    const n = Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 3.4);
    for (let i = 0; i <= n; i++) b.cbox(a[0] + ((c[0] - a[0]) * i) / n, 0.35, a[1] + ((c[1] - a[1]) * i) / n, 0.13, 3.3, 0.13, steel, { skip: 'L' });
    for (const y of [1.1, 2.3, 3.6]) b.beam([a[0], y, a[1]], [c[0], y, c[1]], 0.07, steel);
  };
  rail([x0 + 0.2, z0 + 0.2], [x0 + 0.2, z1 - 0.2]);
  rail([x0 + 0.2, z0 + 0.2], [x1 - 0.2, z0 + 0.2]);
  rail([x0 + 0.2, z1 - 0.2], [x1 - 8, z1 - 0.2]);
  rail([x1 - 0.2, z0 + 0.2], [x1 - 0.2, z1 - 8]);
  for (const [x, z, dx, dz] of [[x0 + 0.4, z0 + 0.4, 1.4, 1.4], [x0 + 0.4, -475, 1.6, 0], [x1 - 0.5, z0 + 0.5, -1.4, 1.4], [x1 - 0.5, -475, -1.6, 0], [x0 + 0.5, z1 - 0.5, 1.4, -1.4]]) lamp(b, x, z, 9.4, dx, dz);
  for (let i = 0; i < 4; i++) bench(b, x0 + 5 + i * 5.6, -475, 0);
}

function garden(b: MeshBuilder) {
  const [x0, z0, x1, z1] = [316.3, 375.8, 341.3, 391];
  const r = rngFrom(12);
  b.box(x0, 0.3, z0, x1, 0.42, z1, mat(0xcdb691), { skip: 'L' });
  b.quad([x0 + 1, 0.44, z1 - 1], [x0 + 8, 0.44, z1 - 1], [x0 + 8, 0.44, z0 + 1], [x0 + 1, 0.44, z0 + 1], mat(0x9dbb5e, { pat: PAT.GRASS, c2: 0x86a84e, cw: 3 }));
  // greenhouse
  const glass = mat(0xbfe0dc, { pat: PAT.CURTAIN, c2: 0xf6f8f4, cw: 1.1, ch: 2.6, fx: 0.1, fy: 0.08, lit: 1 });
  walls(b, x0 + 1.4, z0 + 0.8, x0 + 7.4, z0 + 9.6, 0.42, 3, glass);
  b.gable(x0 + 1.4, z0 + 0.8, x0 + 7.4, z0 + 9.6, 3, 1.9, mat(0xcfe9e4, { pat: PAT.CURTAIN, c2: 0xffffff, cw: 1.1, ch: 1.6, fx: 0.1, fy: 0.08, lit: 0.8 }), 'z', glass, 0.15);
  // beds with tomatoes, salad and flowers
  const beds: [number, number, number][] = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) beds.push([x0 + 11 + i * 3.9, z0 + 2.9 + j * 4.7, (i + j) % 3]);
  for (const [x, z, k] of beds) {
    b.cbox(x, 0.42, z, 2.7, 0.62, 3.5, mat(0x9a6b42), { top: mat(0x5a4030), skip: 'L' });
    for (let i = 0; i < 6; i++) {
      const X = x - 0.75 + (i % 2) * 1.5;
      const Z = z - 1.15 + Math.floor(i / 2) * 1.15;
      if (k === 0) {
        b.cbox(X, 1.04, Z, 0.07, 1.5, 0.07, mat(0xd6b480), { skip: 'L' }).blob(X, 1.8, Z, 0.44, 0.72, 0.44, 6, 4, mat(0x5f9a46));
        for (let q = 0; q < 3; q++) b.blob(X + (r() - 0.2) * 0.7, 1.4 + r() * 0.8, Z + (r() - 0.1) * 0.7, 0.15, 0.15, 0.15, 5, 3, mat(0xd8402f));
      } else if (k === 1) b.blob(X, 1.18, Z, 0.52, 0.34, 0.5, 7, 4, mat([0x9ccb5a, 0x7fb547, 0xa05a86][i % 3]));
      else {
        b.blob(X, 1.2, Z, 0.42, 0.4, 0.42, 6, 4, mat(0x6fa04c));
        for (let q = 0; q < 4; q++) b.blob(X + (r() - 0.5) * 0.8, 1.55 + r() * 0.2, Z + (r() - 0.5) * 0.8, 0.17, 0.12, 0.17, 5, 3, mat([0xf4c63f, 0xe4687c, 0xffffff, 0x8d6fd0][Math.floor(r() * 4)]));
      }
    }
  }
  // sunflowers along the back wall
  for (let i = 0; i < 11; i++) {
    const x = x0 + 9.8 + i * 1.45;
    b.cbox(x, 0.42, z0 + 0.5, 0.09, 2.4 + (i % 3) * 0.4, 0.09, mat(0x6fa04c), { skip: 'L' });
    b.at(x, 2.95 + (i % 3) * 0.4, z0 + 0.6, 0.78, () => void b.blob(0, 0, 0, 0.46, 0.46, 0.1, 9, 4, mat(0xf4bd2c)).blob(0, 0, 0.08, 0.2, 0.2, 0.08, 7, 4, mat(0x5b3a26)));
  }
  tree(b, x0 + 4, z1 - 3.4, 1, 0x86ad4d);
  bench(b, x0 + 6.6, z1 - 2.6, Math.PI / 2);
  // low fence and a gate with an arch
  const wood = mat(0xf3ede0);
  for (let x = x0 + 0.3; x < x1; x += 0.95) if (Math.abs(x - (x1 - 9)) > 1.6) b.cbox(x, 0.36, z1 - 0.2, 0.36, 1.05, 0.1, wood, { skip: 'L' });
  for (let z = z0 + 0.3; z < z1; z += 0.95) b.cbox(x1 - 0.2, 0.36, z, 0.1, 1.05, 0.36, wood, { skip: 'L' });
  for (const k of [-1.5, 1.5]) b.cbox(x1 - 9 + k, 0.36, z1 - 0.2, 0.22, 3, 0.22, wood, { skip: 'L' });
  for (let i = 0; i < 9; i++) b.blob(x1 - 10.5 + i * 0.375, 3.35 + Math.sin((i / 8) * Math.PI) * 0.7, z1 - 0.2, 0.34, 0.3, 0.3, 6, 4, mat(i % 3 ? 0x6b9d4a : 0xe4687c));
  // string lights
  const poles: P2[] = [[x0 + 9.6, z1 - 0.8], [x1 - 0.9, z1 - 0.8], [x1 - 0.9, z0 + 1], [x0 + 9.6, z0 + 1]];
  for (const [x, z] of poles) b.cyl(x, z, 0.09, 0.4, 5.2, 5, mat(0x6a5a4c), null);
  for (let q = 0; q < 4; q++) {
    const [a, c] = [poles[q], poles[(q + 1) % 4]];
    const n = 9;
    let was: [number, number, number] | null = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p: [number, number, number] = [a[0] + (c[0] - a[0]) * t, 5.1 - Math.sin(t * Math.PI) * 1.2, a[1] + (c[1] - a[1]) * t];
      if (was) b.beam(was, p, 0.05, mat(0x3f4449));
      if (i && i < n) b.blob(p[0], p[1] - 0.15, p[2], 0.17, 0.2, 0.17, 5, 3, mat(0xffe2a0, { em: 0.95 }));
      was = p;
    }
  }
}

function music(b: MeshBuilder) {
  const { x, z } = GIFTS.music;
  b.cyl(x, z, 15.4, 0.1, 0.36, 40, mat(0xd9ccb2), mat(0xe2d6bd, { pat: PAT.PAVEMENT, cw: 1.6, ch: 1.6 }));
  b.cyl(x, z, 13.4, 0.36, 0.4, 40, mat(0xb8cf7c), mat(0xa9c465, { pat: PAT.GRASS, c2: 0x93b152, cw: 3 }));
  b.cyl(x, z, 9.2, 0.4, 0.44, 32, mat(0xe2d6bd), mat(0xe2d6bd, { pat: PAT.PAVEMENT, cw: 1.6, ch: 1.6 }));
  // steps, stage, columns, copper roof
  for (const [r, y] of [[6.6, 0.8], [6.1, 1.2], [5.6, 1.6]]) b.cyl(x, z, r, 0.4, y, 8, mat(0xe9e1d0), mat(0xf3ecdc));
  b.cyl(x, z, 5.1, 1.6, 1.72, 8, mat(0xb27a48), mat(0xc08a55));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const p = [x + Math.cos(a) * 4.7, z + Math.sin(a) * 4.7];
    b.cyl(p[0], p[1], 0.2, 1.7, 6.6, 7, mat(0xf7f3e9), null).cbox(p[0], 1.7, p[1], 0.62, 0.4, 0.62, mat(0xe9e1d0)).cbox(p[0], 6.3, p[1], 0.62, 0.3, 0.62, mat(0xe9e1d0));
    const q = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    if (i !== 7 && i !== 0) b.beam([p[0], 2.6, p[1]], [x + Math.cos(q) * 4.7, 2.6, z + Math.sin(q) * 4.7], 0.12, mat(0xd4a03c));
    b.beam([p[0], 6.6, p[1]], [x + Math.cos(q) * 4.7, 6.6, z + Math.sin(q) * 4.7], 0.4, mat(0xf7f3e9));
  }
  b.push().translate(x, 0, z).rotY(Math.PI / 8);
  b.lathe(0, 0, [[5.7, 6.7], [5.75, 7], [4.2, 8.5], [2.3, 9.7], [1.2, 10.3], [1.2, 10.9], [1.45, 11], [0.05, 12.5]], 8, mat(0x6fae9c));
  b.cyl(0, 0, 0.07, 12.3, 13.7, 5, mat(0xe0ad3f), null).blob(0, 13.7, 0, 0.26, 0.26, 0.26, 6, 4, mat(0xe0ad3f));
  b.pop();
  // musicians and a piano
  b.cbox(x - 1, 1.72, z - 0.6, 2, 0.95, 1.2, mat(0x202226)).cbox(x - 1, 2.6, z - 0.1, 2, 0.08, 0.5, mat(0xf7f3e9));
  const man = (X: number, Z: number, c: number, g: number) => {
    b.cbox(X, 1.72, Z, 0.42, 0.75, 0.34, mat(0x2b3038)).cbox(X, 2.45, Z, 0.56, 0.75, 0.4, mat(c)).blob(X, 3.5, Z, 0.27, 0.3, 0.27, 7, 5, mat(0xc98c63)).blob(X, 3.62, Z - 0.04, 0.29, 0.25, 0.28, 7, 4, mat(0x2a211c));
    b.beam([X + 0.1, 2.5, Z + 0.35], [X + 0.75, 3.1, Z + 0.5], 0.2, mat(g));
  };
  man(x + 1.4, z + 1.6, 0xb8453a, 0xe0ad3f);
  man(x + 2.6, z - 0.2, 0x2f5f8f, 0xe0ad3f);
  man(x + 0.1, z + 2.6, 0xf3ede0, 0x9a5a2e);
  // benches in arcs, towards the open side
  for (const [R, n] of [[8.6, 5], [11.2, 7]]) for (let i = 0; i < n; i++) {
    const a = Math.PI / 4 + (i - (n - 1) / 2) * (2.9 / R);
    bench(b, x + Math.cos(a) * R, z + Math.sin(a) * R, -a - Math.PI / 2);
  }
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 4 + 1.15 + (i / 9) * (Math.PI * 2 - 2.3);
    b.blob(x + Math.cos(a) * 11.4, 0.7, z + Math.sin(a) * 11.4, 1, 0.55, 1, 7, 4, mat(i % 2 ? 0x7fa84a : 0xe4687c));
  }
  for (const a of [0.1, 1.47, 3.9]) lamp(b, x + Math.cos(a) * 13.6, z + Math.sin(a) * 13.6, 5.2, -Math.cos(a) * 0.4, -Math.sin(a) * 0.4);
}

function library(b: MeshBuilder) {
  const [x0, z0, x1, z1] = [159.4, 226, 189.2, 238.6];
  const st = 0xefe5cf;
  const h = 11.4;
  b.box(158.8, 0.3, 225.8, 189.7, 0.42, 241, mat(0xd9cfbb, { pat: PAT.PAVEMENT, cw: 1.4, ch: 1.4 }), { skip: 'L' });
  b.box(x0 - 0.2, 0.4, z0, x1 + 0.2, 1.6, z1 + 0.2, mat(shade(st, 0.9)), { skip: 'L' });
  walls(b, x0, z0, x1, z1, 1.6, h, mat(st, { pat: PAT.ARCH, c2: 0xffd98c, cw: 3.7, ch: h - 1.6, fx: 0.56, fy: 0.74, lit: 1, em: 0.03 }), mat(st, { pat: PAT.ARCH, c2: 0x5d7480, cw: 4.2, ch: h - 1.6, fx: 0.5, fy: 0.72, lit: 1 }));
  band(b, x0, z0, x1, z1, h, 1.2, 0.5, mat(shade(st, 1.05)));
  // green roof with a long skylight
  b.hip(x0 - 0.3, z0, x1 + 0.3, z1 + 0.4, h + 1.2, 3.4, 5, 3.6, mat(0x6fa796), mat(0x8cc0b0));
  b.box(x0 + 6, h + 4.5, z0 + 4.4, x1 - 6, h + 5.6, z1 - 3.8, mat(0xfff0c2, { pat: PAT.CURTAIN, c2: 0x5f9686, cw: 1.3, ch: 1.1, fx: 0.14, fy: 0.1, lit: 1, em: 0.12 }), { top: mat(0xcfe7e6), skip: 'L' });
  // portico with columns and steps
  const cx = (x0 + x1) / 2;
  for (let i = 0; i < 4; i++) b.box(cx - 6.4 - i * 0.35, 0.4, z1, cx + 6.4 + i * 0.35, 1.62 - i * 0.32, z1 + 0.8 + i * 0.5, mat(shade(st, 1.02)), { skip: 'L' });
  for (let i = 0; i < 6; i++) b.cyl(cx - 5.4 + i * 2.16, z1 + 0.6, 0.42, 1.6, 9, 10, mat(0xfaf3e3), null, 0.36);
  b.box(cx - 6.3, 9, z1 - 0.2, cx + 6.3, 10, z1 + 1.3, mat(shade(st, 1.05)), { bottom: true });
  b.tri([cx - 6.4, 10, z1 + 1.3], [cx + 6.4, 10, z1 + 1.3], [cx, 13.2, z1 + 1.3], mat(shade(st, 1.08)));
  b.quad([cx + 6.4, 10, z1 + 1.3], [cx + 6.4, 10, z1 - 2], [cx, 13.2, z1 - 2], [cx, 13.2, z1 + 1.3], mat(0x8cc0b0));
  // two piles of giant books instead of lions
  for (const s of [-1, 1]) {
    const X = cx + s * 9;
    b.cbox(X, 0.4, z1 + 1.1, 3.2, 0.7, 2.1, mat(shade(st, 0.94)), { skip: 'L' });
    [0xb8453a, 0x2f6b8f, 0xe0ad3f, 0x3f8a62].forEach((c, i) => {
      b.at(X + ((i * 0.37) % 0.3) - 0.15, 1.1 + i * 0.6, z1 + 1.1, ((i * 1.7) % 0.6) - 0.3, () => {
        b.cbox(0, 0, 0, 2.5 - i * 0.16, 0.56, 1.7, mat(c)).cbox(0.06, 0.08, 0.04, 2.46 - i * 0.16, 0.4, 1.72, mat(0xfaf3e3));
      });
    });
  }
  for (const k of [-12.6, 12.6]) lamp(b, cx + k, z1 + 1.6, 4.4, 0, 0.3);
}

function ferry(b: MeshBuilder) {
  const planks = mat(0xcdb692, { pat: PAT.PLANKS, cw: 3, ch: 0.8, c2: 0xbca581 });
  b.box(318, -1.2, 594, 346, 0.25, 601, mat(0xa88f70), { top: planks, skip: 'L' });
  b.box(343, -1.2, 566, 351, 0.25, 601, mat(0xa88f70), { top: planks, skip: 'L' });
  for (let i = 0; i < 6; i++) for (const x of [343.4, 350.6]) b.cyl(x, 568 + i * 6.4, 0.42, -1.4, 1.9, 7, mat(0x6f5540), mat(0xf3ede0));
  // a glass pavilion with a yellow roof
  walls(b, 326, 595, 339, 599.4, 0.25, 4.2, mat(0xbfdfe4, { pat: PAT.CURTAIN, c2: 0xf6f3ec, cw: 1.7, ch: 4, fx: 0.08, fy: 0.05, lit: 1 }));
  b.box(324.6, 4.2, 594, 340.6, 4.9, 600.8, mat(0xf2b63d), { bottom: true });
  b.quad([326.8, 5, 598.8], [331, 5, 598.8], [331, 5, 594.6], [326.8, 5, 594.6], mat(shade(0xf2b63d, 1.1)));
  // gate with flags
  for (const [i, c] of [0xe0553d, 0x2f8f8a, 0xf2b63d, 0x4b5fa8, 0xe0553d].entries()) {
    const x = 345 + (i % 2) * 4;
    const z = 569 + i * 6.6;
    b.cyl(x, z, 0.1, 0.25, 6.6, 5, mat(0xf3ede0), null);
    b.quad2([x, 5.2, z], [x + 1.5, 5, z - 1.3], [x + 1.5, 6.2, z - 1.3], [x, 6.5, z], mat(c));
  }
  // the boat
  b.at(356.4, -0.7, 582, 0, () => {
    const hull: P2[] = [[-3.6, -14], [3.6, -14], [4.4, -9], [4.4, 9], [3, 14], [0, 16.5], [-3, 14], [-4.4, 9], [-4.4, -9]];
    b.extrude(hull, -0.4, 2.2, mat(0x2f8f8a), { top: mat(0xe2d9c6) });
    b.extrude(hull.map(([x, z]) => [x * 1.01, z * 1.01] as P2), 1.4, 1.75, mat(0xf2b63d), { top: null });
    b.box(-3.7, 2.2, -11, 3.7, 4.9, 10, mat(W), { bottom: true }).box(-3.76, 2.9, -10.4, 3.76, 4.1, 9.4, mat(0xffe6a8, { pat: PAT.CURTAIN, c2: 0x2f4a55, cw: 1.7, ch: 1.2, fx: 0.24, fy: 0, lit: 1 }), { skip: 'tb' });
    b.box(-3.1, 4.9, -9, 3.1, 5.15, 8, mat(0xf2b63d)).box(-1.9, 5.1, 2.4, 1.9, 7.4, 6.2, mat(0xffffff)).box(-1.95, 5.9, 2.8, 1.95, 6.9, 6.26, mat(0x26323b), { skip: 'tb' });
    for (let i = 0; i < 5; i++) for (const s of [-1.6, 1.6]) b.cbox(s, 5.15, -7.6 + i * 1.9, 2, 0.5, 0.6, mat(0xc99a6a));
    b.cyl(0, -8.2, 0.7, 5.1, 8, 9, mat(0x2f8f8a), mat(0x2a2d31)).cyl(0, -8.2, 0.74, 6.4, 7.1, 9, mat(0xf2b63d), null);
    b.beam([0, 7.4, 4.2], [0, 11, 4.2], 0.12, mat(W));
    b.quad2([0, 9.6, 4.2], [0, 9.7, 1.8], [0, 10.9, 1.8], [0, 11, 4.2], mat(0xf2b63d));
  });
  b.box(350, 0.2, 584, 353.2, 0.4, 587, mat(W), { bottom: true });
}

function hospital(b: MeshBuilder) {
  const [x0, z0, x1, z1] = [313.4, -324, 334.6, -310.4];
  const h = 4.6 + FL * 5;
  const r = rngFrom(5);
  b.box(313.2, 0.3, -324.2, 341.3, 0.42, -309, mat(0xe3dccd, { pat: PAT.PAVEMENT, cw: 1.4, ch: 1.4 }), { skip: 'L' });
  walls(b, x0, z0, x1, z1, 0.4, 4.6, mat(0xffe3ac, { pat: PAT.CURTAIN, c2: W, cw: 2.6, ch: 4.2, fx: 0.1, fy: 0.08, lit: 1 }));
  walls(b, x0, z0, x1, z1, 4.6, h, mat(W, { pat: PAT.RIBBON, c2: 0x6d93a3, cw: 2.6, ch: FL, fy: 0.5, lit: 0.9 }));
  // coloured panels between the windows, like building blocks
  const cols = [0xf2b63d, 0xe45f6b, 0x4fb0a5, 0x5b7fd0, 0xf08a4b, 0x9bc25a];
  for (let f = 0; f < 5; f++) {
    const y = 4.6 + f * FL;
    for (let i = 0; i < 8; i++) if (r() < 0.5) b.box(x0 + 0.1 + i * 2.65, y + 0.2, z1, x0 + 1.5 + i * 2.65, y + FL - 0.2, z1 + 0.22, mat(cols[Math.floor(r() * 6)]), { skip: 'L' });
    for (let i = 0; i < 5; i++) if (r() < 0.5) b.box(x1, y + 0.2, z0 + 0.4 + i * 2.7, x1 + 0.22, y + FL - 0.2, z0 + 1.9 + i * 2.7, mat(cols[Math.floor(r() * 6)]), { skip: 'L' });
  }
  flatRoof(b, x0, z0, x1, z1, h, mat(W), mat(0xb7cf86, { pat: PAT.GRASS, c2: 0x9dbb68, cw: 3 }), 1.1);
  // playground on the roof
  b.cyl(x0 + 5, z0 + 5.4, 2.4, h, h + 0.3, 16, mat(0xf2b63d), mat(0xf6c95f)).cyl(x0 + 5, z0 + 5.4, 0.14, h, h + 3.2, 6, mat(0xe45f6b), null).lathe(x0 + 5, z0 + 5.4, [[1.8, h + 2.6], [0.05, h + 3.9]], 10, mat(0xe45f6b, { pat: PAT.STRIPES, c2: W, cw: 0.8 }));
  tree(b.push().translate(0, h - 0.4, 0) as MeshBuilder, x0 + 11, z0 + 3.4, 0.7, 0x86ad4d);
  b.pop();
  b.cbox(x0 + 16.4, h, z0 + 4, 5, 2.8, 4, mat(shade(W, 0.96)), { skip: 'L' });
  hvac(b, x0 + 12, h, z0 + 9.6, 0.9);
  // heart sign that faces the viewer
  const [sx, sy, sz] = [x1 - 4.4, h + 5.2, z1 - 2.4];
  b.cbox(sx, h, sz, 0.35, 2.2, 0.35, mat(0x50585e));
  for (let i = 0; i < 28; i++) {
    const p = (a: number, k: number, d: number): [number, number, number] => [sx + Math.cos(a) * 3.1 * k * C + C * d, sy + Math.sin(a) * 3.1 * k, sz - Math.cos(a) * 3.1 * k * C + C * d];
    const [a, c] = [(i / 28) * Math.PI * 2, ((i + 1) / 28) * Math.PI * 2];
    b.tri([sx + C * 0.1, sy, sz + C * 0.1], p(a, 1, 0.1), p(c, 1, 0.1), mat(0xe45f6b, { em: 0.42 })).quad(p(a, 1, 0.1), p(a, 1.1, 0.08), p(c, 1.1, 0.08), p(c, 1, 0.1), mat(0xffffff)).quad(p(c, 1.1, 0.08), p(a, 1.1, 0.08), p(a, 1.1, -0.3), p(c, 1.1, -0.3), mat(0xb7475a));
  }
  const s = 2.1;
  b.quad([sx - s * C + 0.15, sy - s, sz + s * C + 0.15], [sx + s * C + 0.15, sy - s, sz - s * C + 0.15], [sx + s * C + 0.15, sy + s, sz - s * C + 0.15], [sx - s * C + 0.15, sy + s, sz + s * C + 0.15], sign(0xe45f6b, 0xffffff, HEART_SLOT, s * 2, s * 2, 0.42));
  // the slide between the floors
  const [px, pz] = [338.2, -313.4];
  b.cyl(px, pz, 0.36, 0.4, h - 1, 8, mat(W), null);
  const turns = 4.25;
  const n = 74;
  let was: [number, number, number] | null = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = -0.4 + t * turns * Math.PI * 2;
    const p: [number, number, number] = [px + Math.cos(a) * 2.2, h - 2.6 - t * (h - 4.2), pz + Math.sin(a) * 2.2];
    if (was) b.beam(was, p, 1.15, mat(Math.floor(i / 6) % 2 ? 0xf2b63d : 0xf6c95f));
    was = p;
  }
  b.beam([x1 - 0.4, h - 2.6, pz], [px + 1.4, h - 2.6, pz - 1], 1.25, mat(0xf2b63d));
  b.cyl(px + 0.6, pz + 1.6, 2.6, 0.42, 0.5, 18, mat(0x4fb0a5), mat(0x6cc4b9));
  tree(b, 339.4, -321.6, 0.9, 0x86ad4d);
  // entrance
  b.box(x0 + 7, 3.4, z1, x0 + 14, 3.9, z1 + 1.9, mat(0x4fb0a5), { bottom: true });
}

/** The arena wears the player's name. */
function stadium(b: MeshBuilder, o: Owner) {
  const [x, z] = [114, 74];
  const R = 17;
  const dark = 0x1d2027;
  // lit rings in the company colour
  b.cyl(x, z, R + 0.35, 9.6, 14.2, 40, mat(dark), null).cyl(x, z, R + 0.5, 9.2, 9.6, 40, mat(o.color, { em: 0.55 }), mat(o.color)).cyl(x, z, R + 0.5, 14.2, 14.7, 40, mat(o.color, { em: 0.55 }), mat(o.color));
  for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) {
    // the name runs around the drum, twice on the side one can see
    const a0 = -0.6 + k * 1.3 + (i / 9) * 1.1;
    const a1 = a0 + 1.1 / 9;
    const p = (a: number, y: number): [number, number, number] => [x + Math.sin(a) * (R + 0.42), y, z + Math.cos(a) * (R + 0.42)];
    b.face(p(a0, 10.3), p(a1, 10.3), p(a1, 13.6), p(a0, 13.6), sign(dark, 0xffffff, NAME_SLOT, 1, 1, 0.02), [i / 9, 0, (i + 1) / 9, 1]);
  }
  // crown on the roof
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    b.beam([x + Math.cos(a) * 16, 14.6, z + Math.sin(a) * 16], [x + Math.cos(a + 0.1) * 11.4, 20, z + Math.sin(a + 0.1) * 11.4], 0.42, mat(W));
  }
  b.lathe(x, z, [[11.8, 19.7], [11.8, 20.4], [10.9, 20.4], [10.9, 19.7]], 36, mat(o.color, { em: 0.35 }));
  // big sign towards the viewer, on the side that no tower hides
  const [w, h, y] = [10.5, 4.2, 21.6];
  const q = (u: number, v: number, d: number): [number, number, number] => [x - 3 + (u - 9.4) * C + d * C, y + v, z + 5 - (u - 9.4) * C + d * C];
  b.quad(q(-w, 0, 0), q(w, 0, 0), q(w, h, 0), q(-w, h, 0), sign(o.color, o.ink, NAME_SLOT, w * 2, h, 0.2));
  b.quad(q(-w, h, 0), q(w, h, 0), q(w, h, -0.8), q(-w, h, -0.8), mat(shade(o.color, 1.15))).quad(q(w, 0, 0), q(w, 0, -0.8), q(w, h, -0.8), q(w, h, 0), mat(shade(o.color, 0.7)));
  for (const u of [-6, 0, 8]) b.beam(q(u, 0.2, -0.5), q(u * 0.8 + 1.4, 15 - y, -0.5), 0.4, mat(0x50585e));
}

export interface Owner {
  color: number;
  ink: number;
  name: string;
}
const MAKE: Record<string, (b: MeshBuilder, o: Owner) => void> = { court, garden, music, library, ferry, hospital, stadium };
/** Every gift has an own number, so that it can grow out of the ground. */
export const giftId = (id: string) => 4000 + Object.keys(GIFTS).indexOf(id);
export function buildGifts(b: MeshBuilder, ids: string[], o: Owner) {
  for (const id of ids) {
    if (!MAKE[id]) continue;
    b.bld = giftId(id);
    MAKE[id](b, o);
  }
  b.bld = 0;
  return b;
}
