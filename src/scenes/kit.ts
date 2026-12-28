/** Everything that can stand in a room. Units are metres; y is up; a thing with rotation 0 faces +z. */
import { type Mat, MeshBuilder, mat, mixColor, PAT, shade, type V3 } from '../gfx/mesh';
import { BOTTOMS, HAIR, SHOES, SKIN, TOPS } from '../gfx/models/actors';
import type { Renderer } from '../gfx/renderer';

export const HALF = Math.PI / 2;
export interface Stop {
  x: number;
  z: number;
  /** seconds to get here from the stop before, and to wait here */
  go: number;
  stay?: number;
  yaw?: number;
  pose?: number;
  item?: number;
  y?: number;
}
export interface Figure {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pose: number;
  cols: number[];
  hair: number;
  outfit: number;
  item: number;
  scale: number;
  /** a round through the room, and where in it the person starts (seconds) */
  loop?: Stop[];
  at?: number;
  /** where in the step the person is */
  ph: number;
  /** never moves: a statue in mid-stride */
  fixed?: boolean;
  tag?: string;
}
export interface Prop {
  model: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  cols: number[];
  loop?: Stop[];
  at?: number;
}
export interface Hole {
  /** distance from the corner of the room, height of the sill, size */
  u: number;
  y: number;
  w: number;
  h: number;
  kind?: 'win' | 'door' | 'open' | 'arch';
  cols?: number;
  rows?: number;
  frame?: number;
  view?: 'city' | 'sky' | 'dark' | 'light' | 'hall';
}
export interface WallSpec {
  m: Mat;
  base?: Mat;
  baseH?: number;
  trim?: number;
  holes?: Hole[];
  cap?: number;
}
export type Side = 'L' | 'R';
export interface Pal {
  wood: number;
  top: number;
  metal: number;
  seat: number;
  accent: number;
  lamp: number;
}

export const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const G = [0x4f8a4c, 0x3f7a4a, 0x66a052, 0x2f6b4f, 0x7fae5b];

export class Room {
  /** casts shadows / does not / see-through */
  b = new MeshBuilder();
  n = new MeshBuilder();
  g = new MeshBuilder();
  people: Figure[] = [];
  props: Prop[] = [];
  W = 8;
  D = 7;
  H = 3.2;
  low = 0.24;
  night = 0;
  /** a point where money flies up when a guest is served */
  till: V3 | null = null;
  rate = 0;
  /** corners that the view must show, when they differ from the room itself */
  frame: V3[] | null = null;
  /** the area that throws shadows, when it differs from the room */
  lit: { x0: number; z0: number; x1: number; z1: number; h: number } | null = null;
  /** extra movement, drawn before every picture */
  tick: ((R: Renderer, t: number, d: number) => void) | null = null;
  r: () => number;
  constructor(seed = 1) {
    this.r = rng(seed);
  }
  pick<T>(a: readonly T[]): T {
    return a[Math.floor(this.r() * a.length)];
  }

  // ---------- shell ----------
  size(W: number, D: number, H = 3.2) {
    this.W = W;
    this.D = D;
    this.H = H;
    return this;
  }
  floor(m: Mat, edge = shade(m.c, 0.55)) {
    const { W, D, low } = this;
    this.n.face([0, 0, D], [W, 0, D], [W, 0, 0], [0, 0, 0], m, [0, D, W, 0]);
    this.b.box(0, -low, 0, W, -0.004, D, mat(edge), { skip: 't' });
    return this;
  }
  /** One of the two back walls. L stands at x = 0 and shows on the left, R stands at z = 0. */
  wall(side: Side, s: WallSpec) {
    const { H } = this;
    const len = side === 'R' ? this.W : this.D;
    const holes = s.holes ?? [];
    const cap = s.cap ?? shade(s.m.c, 0.5);
    const T = 0.17;
    const P = (u: number, y: number, o: number): V3 => (side === 'R' ? [u, y, o] : [o, y, u]);
    const face = (b: MeshBuilder, u0: number, y0: number, u1: number, y1: number, o: number, m: Mat, up = m) =>
      side === 'R'
        ? b.face(P(u0, y0, o), P(u1, y0, o), P(u1, y1, o), P(u0, y1, o), m, [u0, y0, u1, y1], up)
        : b.face(P(u1, y0, o), P(u0, y0, o), P(u0, y1, o), P(u1, y1, o), m, [-u1, y0, -u0, y1], up);
    const block = (b: MeshBuilder, u0: number, y0: number, u1: number, y1: number, o0: number, o1: number, m: Mat) => (side === 'R' ? b.box(u0, y0, o0, u1, y1, o1, m) : b.box(o0, y0, u0, o1, y1, u1, m));
    const bh = s.base ? (s.baseH ?? 1) : 0;
    const us = [0, len, ...holes.flatMap((h) => [h.u, h.u + h.w])].sort((a, b) => a - b);
    const ys = [0, H, ...(bh ? [bh] : []), ...holes.flatMap((h) => [h.y, h.y + h.h])].sort((a, b) => a - b);
    for (let i = 0; i < us.length - 1; i++) {
      for (let j = 0; j < ys.length - 1; j++) {
        const [u0, u1, y0, y1] = [us[i], us[i + 1], ys[j], ys[j + 1]];
        if (u1 - u0 < 1e-4 || y1 - y0 < 1e-4) continue;
        const cu = (u0 + u1) / 2;
        const cy = (y0 + y1) / 2;
        if (holes.some((h) => cu > h.u && cu < h.u + h.w && cy > h.y && cy < h.y + h.h)) continue;
        face(this.b, u0, y0, u1, y1, 0, cy < bh ? s.base! : s.m);
      }
    }
    // cut edge
    block(this.b, side === 'R' ? 0 : -T, H, len, H + 0.06, -T, 0, mat(cap));
    if (side === 'R') this.b.box(len, -this.low, -T, len + 0.001, H + 0.06, 0, mat(cap));
    else this.b.box(-T, -this.low, len, 0, H + 0.06, len + 0.001, mat(cap));
    if (bh) {
      for (const [a, b] of gaps(len, holes.filter((h) => h.y < bh && h.y + h.h > bh))) block(this.b, a, bh, b, bh + 0.06, 0, 0.035, mat(s.trim ?? shade(s.base!.c, 0.8)));
    }
    for (const [a, b] of gaps(len, holes.filter((h) => h.y < 0.1))) block(this.b, a, 0, b, 0.11, 0, 0.03, mat(s.trim ?? shade((s.base ?? s.m).c, 0.72)));
    for (const h of holes) {
      const f = mat(h.frame ?? 0xf2ece0);
      const [u0, u1, y0, y1] = [h.u, h.u + h.w, h.y, h.y + h.h];
      const t = 0.07;
      // reveal
      block(this.n, u0, y0 - 0.02, u1, y0, -T, 0.0, f);
      this.view(face, u0, y0, u1, y1, h);
      if (h.kind === 'open') continue;
      block(this.b, u0 - 0.02, y0, u0 + t, y1, -0.1, 0.04, f);
      block(this.b, u1 - t, y0, u1 + 0.02, y1, -0.1, 0.04, f);
      block(this.b, u0 - 0.02, y1 - t, u1 + 0.02, y1 + 0.02, -0.1, 0.04, f);
      if (h.kind === 'door') continue;
      block(this.b, u0 - 0.06, y0 - 0.05, u1 + 0.06, y0 + 0.03, -0.1, 0.12, f);
      const c = h.cols ?? Math.max(1, Math.round(h.w / 0.9));
      const r = h.rows ?? 1;
      for (let i = 1; i < c; i++) {
        const u = u0 + (h.w * i) / c;
        block(this.b, u - 0.025, y0, u + 0.025, y1, -0.08, 0.02, f);
      }
      for (let i = 1; i < r; i++) {
        const y = y0 + (h.h * i) / r;
        block(this.b, u0, y - 0.022, u1, y + 0.022, -0.08, 0.02, f);
      }
      // two soft streaks of light on the glass
      const S = mat(0xffffff, { em: 0.2 });
      for (const [a, w] of [[0.18, 0.16], [0.42, 0.06]]) {
        const x0 = u0 + h.w * a;
        const k = h.h * 0.45;
        const q: V3[] = [P(x0, y0, -0.05), P(Math.min(u1, x0 + w * h.w), y0, -0.05), P(Math.min(u1, x0 + w * h.w + k), y1, -0.05), P(Math.min(u1, x0 + k), y1, -0.05)];
        if (side === 'R') this.g.quad(q[0], q[1], q[2], q[3], S);
        else this.g.quad(q[1], q[0], q[3], q[2], S);
      }
    }
    return this;
  }
  private view(face: (b: MeshBuilder, u0: number, y0: number, u1: number, y1: number, o: number, m: Mat, up?: Mat) => void, u0: number, y0: number, u1: number, y1: number, h: Hole) {
    const nt = this.night;
    const v = h.view ?? 'city';
    const em = 0.72;
    if (v === 'dark') return void face(this.n, u0, y0, u1, y1, -0.16, mat(0x1c1a20, { em: 0.3 }));
    if (v === 'light') return void face(this.n, u0, y0, u1, y1, -0.16, mat(0xfff0cf, { em: 0.85 }));
    if (v === 'hall') return void face(this.n, u0, y0, u1, y1, -0.16, mat(0x6b5a50, { em: 0.4 }), mat(0x8c7866, { em: 0.5 }));
    const lowC = mixColor(0xd9eef2, nt > 0.7 ? 0x2c3a63 : 0xf2b48c, nt);
    const topC = mixColor(0x86c5dc, nt > 0.7 ? 0x141d3f : 0x7d86b5, nt);
    face(this.n, u0, y0, u1, y1, -0.16, mat(lowC, { em }), mat(topC, { em }));
    if (v === 'sky') return;
    const far = mixColor(0xa9cbd8, nt > 0.7 ? 0x25305a : 0xb08f9f, nt);
    const near = mixColor(0x86aebf, nt > 0.7 ? 0x1a2347 : 0x84708f, nt);
    const lay = (c: number, o: number, k: number, wd: number, win: boolean) => {
      let u = u0 - this.r() * wd;
      while (u < u1) {
        const w = wd * (0.6 + this.r() * 0.9);
        const a = Math.max(u0, u);
        const b = Math.min(u1, u + w);
        const top = y0 + h.h * k * (0.45 + this.r() * 0.75);
        if (b - a > 0.05) face(this.n, a, y0, b, Math.min(y1, top), o, mat(c, { em: 0.62, pat: win ? PAT.WIN : 0, c2: nt > 0.4 ? 0xffd98a : shade(c, 1.22), cw: 0.13, ch: 0.17, fx: 0.42, fy: 0.45, lit: 0.6, seed: Math.floor(u * 7) & 63 }));
        u += w + this.r() * 0.1;
      }
    };
    lay(far, -0.15, 0.75, 0.5, false);
    lay(near, -0.14, 0.5, 0.62, true);
  }
  /** A frame on a wall: x runs along it, z comes out of it. */
  on(side: Side, u: number, y: number, fn: () => void) {
    if (side === 'R') this.b.at(u, y, 0, 0, fn);
    else this.b.at(0, y, u, HALF, fn);
    return this;
  }
  both(x: number, y: number, z: number, rot: number, fn: (b: MeshBuilder, n: MeshBuilder, g: MeshBuilder) => void) {
    const { b, n, g } = this;
    for (const q of [b, n, g]) {
      q.push().translate(x, y, z);
      if (rot) q.rotY(rot);
    }
    fn(b, n, g);
    for (const q of [b, n, g]) q.pop();
    return this;
  }

  // ---------- light ----------
  pendant(x: number, z: number, y: number, c: number, kind: 'cone' | 'globe' | 'bulb' | 'dome' | 'tube' = 'cone') {
    const { b, n, H } = this;
    b.cyl(x, z, 0.008, y + 0.2, H + 0.02, 4, mat(0x2a2724), null);
    const glow = mat(0xffe2a3, { em: 1 });
    if (kind === 'cone') {
      b.lathe(x, z, [[0.2, y], [0.19, y + 0.02], [0.06, y + 0.2], [0.02, y + 0.26]], 14, mat(c));
      n.disc(x, y + 0.004, z, 0.17, 12, glow);
      n.blob(x, y - 0.005, z, 0.06, 0.05, 0.06, 8, 5, glow);
    } else if (kind === 'dome') {
      b.lathe(x, z, [[0.27, y], [0.25, y + 0.11], [0.16, y + 0.2], [0.03, y + 0.24]], 16, mat(c));
      n.blob(x, y + 0.02, z, 0.08, 0.06, 0.08, 8, 5, glow);
    } else if (kind === 'globe') {
      b.cyl(x, z, 0.035, y + 0.18, y + 0.26, 8, mat(c));
      n.blob(x, y + 0.08, z, 0.13, 0.13, 0.13, 12, 8, glow);
    } else if (kind === 'bulb') {
      b.cyl(x, z, 0.025, y + 0.12, y + 0.22, 7, mat(0x3a332c));
      n.blob(x, y + 0.05, z, 0.06, 0.085, 0.06, 9, 6, glow);
    } else {
      n.box(x - 0.6, y + 0.1, z - 0.04, x + 0.6, y + 0.15, z + 0.04, glow);
      b.box(x - 0.62, y + 0.15, z - 0.05, x + 0.62, y + 0.19, z + 0.05, mat(c));
    }
    return this;
  }
  floorLamp(x: number, z: number, c: number, shadeC = 0xf3e2bd) {
    this.b.cyl(x, z, 0.14, 0, 0.03, 12, mat(c)).cyl(x, z, 0.014, 0.03, 1.45, 5, mat(c), null);
    this.n.lathe(x, z, [[0.2, 1.36], [0.13, 1.66]], 12, mat(shadeC, { em: 0.75 }));
    return this;
  }
  tableLamp(x: number, y: number, z: number, c: number) {
    this.b.lathe(x, z, [[0.06, y], [0.07, y + 0.08], [0.02, y + 0.17]], 9, mat(c));
    this.n.lathe(x, z, [[0.12, y + 0.16], [0.075, y + 0.32]], 10, mat(0xf7e3b6, { em: 0.8 })).disc(x, y + 0.32, z, 0.075, 10, mat(0xfff2cf, { em: 1 }));
    return this;
  }
  chandelier(x: number, z: number, y: number, r: number, c = 0xcfa14a) {
    const { b, n, H } = this;
    b.cyl(x, z, 0.012, y, H + 0.02, 5, mat(c), null);
    for (const [k, h, m] of [[1, 0, 12], [0.62, 0.24, 8]] as const) {
      const R = r * k;
      b.lathe(x, z, [[R - 0.02, y + h], [R + 0.02, y + h], [R + 0.02, y + h + 0.045], [R - 0.02, y + h + 0.045], [R - 0.02, y + h]], 22, mat(c));
      for (let i = 0; i < m; i++) {
        const a = (i / m) * Math.PI * 2;
        const px = x + Math.cos(a) * R;
        const pz = z + Math.sin(a) * R;
        n.cyl(px, pz, 0.018, y + h + 0.04, y + h + 0.13, 5, mat(0xfff7e6, { em: 0.7 }), null);
        n.blob(px, y + h + 0.17, pz, 0.028, 0.045, 0.028, 6, 4, mat(0xffe3a0, { em: 1 }));
        n.blob(px, y + h - 0.07, pz, 0.022, 0.05, 0.022, 5, 4, mat(0xeaf4f6, { em: 0.45 }));
      }
    }
    b.lathe(x, z, [[0.0, y - 0.08], [0.07, y], [0.045, y + 0.16], [0.02, y + 0.4]], 10, mat(c));
    return this;
  }

  // ---------- furniture ----------
  rug(x: number, z: number, w: number, d: number, c: number, c2: number, pat: number = PAT.FLAT) {
    const { n } = this;
    n.box(x - w / 2, 0, z - d / 2, x + w / 2, 0.014, z + d / 2, mat(c2));
    n.box(x - w / 2 + 0.12, 0.012, z - d / 2 + 0.12, x + w / 2 - 0.12, 0.018, z + d / 2 - 0.12, mat(c, { pat, c2: mixColor(c, c2, 0.5), cw: 0.36, ch: 0.36, fx: 1 }));
    return this;
  }
  roundRug(x: number, z: number, r: number, c: number, c2: number) {
    this.n.cyl(x, z, r, 0, 0.014, 28, mat(c2)).cyl(x, z, r - 0.14, 0.01, 0.018, 28, mat(c));
    return this;
  }
  chair(x: number, z: number, rot: number, kind: 'wood' | 'metal' | 'shell' | 'velvet' | 'rattan' | 'office', c: number, leg = 0x4a3526) {
    this.b.at(x, 0, z, rot, () => {
      const { b } = this;
      const m = mat(c);
      const L = mat(leg);
      if (kind === 'office') {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          b.beam([0, 0.07, 0], [Math.cos(a) * 0.26, 0.05, Math.sin(a) * 0.26], 0.035, L);
        }
        b.cyl(0, 0, 0.025, 0.06, 0.42, 6, mat(0x8b9196), null);
        b.box(-0.23, 0.42, -0.22, 0.23, 0.5, 0.23, m);
        b.box(-0.21, 0.58, -0.27, 0.21, 1.02, -0.21, m);
        b.box(-0.03, 0.42, -0.28, 0.03, 0.62, -0.25, L);
        return;
      }
      if (kind === 'velvet') {
        for (const [i, j] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) b.cyl(i, j, 0.016, 0, 0.36, 5, mat(0xc49a4a), null);
        b.lathe(0, 0, [[0.24, 0.35], [0.27, 0.4], [0.26, 0.46], [0.0, 0.48]], 14, m);
        for (let i = 0; i < 7; i++) {
          const a = Math.PI + (i / 6) * Math.PI;
          b.cyl(Math.cos(a) * 0.25, Math.sin(a) * 0.23, 0.05, 0.4, 0.8 + Math.sin((i / 6) * Math.PI) * 0.06, 6, m);
        }
        return;
      }
      for (const [i, j] of [[-0.18, 0.18], [0.18, 0.18], [-0.18, -0.18], [0.18, -0.18]]) b.beam([i, 0.44, j], [i * 1.12, 0, j * 1.12], 0.028, L);
      if (kind === 'wood') {
        b.cyl(0, 0, 0.215, 0.43, 0.465, 14, m);
        for (const i of [-0.18, 0.18]) b.beam([i, 0.45, -0.17], [i, 0.86, -0.23], 0.026, L);
        b.box(-0.2, 0.78, -0.245, 0.2, 0.88, -0.215, m);
        b.box(-0.19, 0.63, -0.225, 0.19, 0.67, -0.2, m);
      } else if (kind === 'metal') {
        b.box(-0.2, 0.43, -0.2, 0.2, 0.46, 0.2, m);
        for (const i of [-0.18, 0.18]) b.beam([i, 0.45, -0.18], [i, 0.84, -0.23], 0.024, m);
        b.box(-0.2, 0.74, -0.24, 0.2, 0.86, -0.215, m);
        b.box(-0.05, 0.46, -0.215, 0.05, 0.75, -0.2, m);
      } else if (kind === 'shell') {
        b.lathe(0, 0.02, [[0.12, 0.41], [0.23, 0.45], [0.24, 0.49], [0.18, 0.47], [0, 0.45]], 14, m);
        b.push().translate(0, 0.46, -0.17).rotX(-0.18);
        b.box(-0.2, 0, -0.03, 0.2, 0.36, 0.01, m);
        b.pop();
      } else {
        const w = mat(c, { pat: PAT.TILES, c2: shade(c, 0.78), cw: 0.045, ch: 0.045, fx: 0.5 });
        b.cyl(0, 0, 0.22, 0.42, 0.47, 12, w);
        b.push().translate(0, 0.46, -0.2).rotX(-0.14);
        b.box(-0.21, 0, -0.025, 0.21, 0.42, 0.02, w);
        b.pop();
      }
    });
    return this;
  }
  stool(x: number, z: number, h: number, c: number, leg = 0x3b3f45) {
    const { b } = this;
    b.cyl(x, z, 0.17, h - 0.05, h, 12, mat(c));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78;
      b.beam([x + Math.cos(a) * 0.1, h - 0.04, z + Math.sin(a) * 0.1], [x + Math.cos(a) * 0.19, 0, z + Math.sin(a) * 0.19], 0.022, mat(leg));
    }
    b.lathe(x, z, [[0.15, h * 0.36], [0.165, h * 0.36], [0.165, h * 0.36 + 0.02], [0.15, h * 0.36 + 0.02]], 10, mat(leg));
    return this;
  }
  table(x: number, z: number, r: number, c: number, leg: number, kind: 'round' | 'square' | 'marble' = 'round', h = 0.74) {
    const { b } = this;
    const L = mat(leg);
    if (kind === 'square') {
      b.box(x - r, h - 0.04, z - r, x + r, h, z + r, mat(c, { pat: PAT.PLANKS, c2: shade(c, 0.86), cw: 0.8, ch: 0.16 }));
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(x + i * (r - 0.05) - 0.022, 0, z + j * (r - 0.05) - 0.022, x + i * (r - 0.05) + 0.022, h - 0.04, z + j * (r - 0.05) + 0.022, L);
    } else {
      b.cyl(x, z, r, h - 0.035, h, 20, mat(c));
      if (kind === 'marble') b.lathe(x, z, [[r + 0.006, h - 0.04], [r + 0.012, h - 0.02], [r + 0.006, h]], 20, mat(0xc49a4a));
      b.lathe(x, z, [[0.2, 0], [0.2, 0.02], [0.035, 0.06], [0.028, h - 0.04]], 12, L);
    }
    return this;
  }
  longTable(x0: number, z0: number, x1: number, z1: number, c: number, leg: number, h = 0.75) {
    const { b } = this;
    b.box(x0, h - 0.06, z0, x1, h, z1, mat(c, { pat: PAT.PLANKS, c2: shade(c, 0.84), cw: 1.1, ch: 0.2 }));
    for (const x of [x0 + 0.12, x1 - 0.12]) {
      for (const z of [z0 + 0.08, z1 - 0.08]) b.box(x - 0.03, 0, z - 0.03, x + 0.03, h - 0.06, z + 0.03, mat(leg));
    }
    return this;
  }
  sofa(x: number, z: number, rot: number, len: number, c: number, leg = 0x4a3526) {
    const { b } = this;
    const m = mat(c);
    const d = mat(shade(c, 0.88));
    const l = mat(shade(c, 1.12));
    b.at(x, 0, z, rot, () => {
      const h = len / 2;
      for (const i of [-h + 0.1, h - 0.1]) for (const j of [-0.3, 0.32]) b.cyl(i, j, 0.025, 0, 0.13, 6, mat(leg), null);
      b.box(-h, 0.12, -0.4, h, 0.34, 0.4, d);
      b.box(-h, 0.3, -0.42, h, 0.8, -0.2, m);
      for (const i of [-1, 1]) b.box(i < 0 ? -h - 0.02 : h - 0.15, 0.12, -0.42, i < 0 ? -h + 0.15 : h + 0.02, 0.58, 0.4, m);
      const n = Math.max(1, Math.round((len - 0.3) / 0.68));
      const w = (len - 0.32) / n;
      for (let i = 0; i < n; i++) {
        const a = -h + 0.16 + w * i;
        b.box(a + 0.01, 0.33, -0.2, a + w - 0.01, 0.46, 0.38, l);
        b.push().translate(a + w / 2, 0.45, -0.18).rotX(-0.2);
        b.box(-w / 2 + 0.02, 0, -0.06, w / 2 - 0.02, 0.36, 0.06, l);
        b.pop();
      }
    });
    return this;
  }
  bench(x: number, z: number, rot: number, len: number, c: number, back: number, h = 1.15) {
    const { b } = this;
    b.at(x, 0, z, rot, () => {
      b.box(-len / 2, 0, -0.28, len / 2, 0.36, 0.26, mat(back));
      b.box(-len / 2, 0.36, -0.22, len / 2, 0.47, 0.28, mat(c));
      b.box(-len / 2, 0.36, -0.32, len / 2, h, -0.2, mat(c, { pat: PAT.CORRUGATED, cw: 0.24, ch: 1 }));
      b.box(-len / 2 - 0.02, h, -0.34, len / 2 + 0.02, h + 0.05, -0.18, mat(back));
    });
    return this;
  }
  plant(x: number, z: number, s = 1, kind: 'fig' | 'palm' | 'snake' | 'fern' = 'fig', pot = 0xe9dfcf, y = 0) {
    const { b } = this;
    const r = 0.17 * s;
    b.lathe(x, z, [[r * 0.72, y], [r, y + 0.3 * s], [r * 1.06, y + 0.32 * s], [r * 0.9, y + 0.32 * s], [r * 0.88, y + 0.27 * s]], 12, mat(pot));
    b.disc(x, y + 0.27 * s, z, r * 0.88, 10, mat(0x4b382a));
    const top = y + 0.27 * s;
    if (kind === 'fig') {
      b.beam([x, top, z], [x + 0.03 * s, top + 0.75 * s, z], 0.035 * s, mat(0x7a5a3d));
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const q = 0.17 * s * (0.4 + (i % 3) * 0.35);
        b.blob(x + Math.cos(a) * q, top + (0.62 + (i / 7) * 0.62) * s, z + Math.sin(a) * q, 0.18 * s, 0.15 * s, 0.18 * s, 7, 5, mat(this.pick(G)));
      }
    } else if (kind === 'snake') {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const q = r * 0.55 * Math.sqrt(i / 9);
        this.leaf([x + Math.cos(a) * q, top, z + Math.sin(a) * q], a, 0.05 * s, (0.45 + this.r() * 0.4) * s, 0.055 * s, i % 2 ? 0x6fa65c : 0x4d8350);
      }
    } else {
      const m = kind === 'palm' ? 11 : 15;
      const up = kind === 'palm' ? 0.85 * s : 0.05 * s;
      if (kind === 'palm') b.beam([x, top, z], [x, top + up, z], 0.05 * s, mat(0x8a6a48));
      for (let i = 0; i < m; i++) {
        const a = i * 2.399;
        const lift = 0.35 + (i / m) * 0.55;
        this.leaf([x, top + up, z], a, (0.62 - (i / m) * 0.25) * s, lift * 0.7 * s, 0.075 * s, this.pick(G));
      }
    }
    return this;
  }
  /** A leaf that rises from a point, bends over and hangs. */
  leaf(p: V3, a: number, reach: number, rise: number, w: number, c: number) {
    const { b } = this;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const N = 4;
    const pt = (t: number, k: number): V3 => {
      const d = reach * t;
      const h = rise * (t * 1.9 - t * t * 1.35);
      const q = w * Math.sin(Math.min(1, t * 1.15 + 0.1) * Math.PI) * k;
      return [p[0] + ca * d - sa * q, p[1] + h, p[2] + sa * d + ca * q];
    };
    for (let i = 0; i < N; i++) b.quad2(pt(i / N, -1), pt(i / N, 1), pt((i + 1) / N, 1), pt((i + 1) / N, -1), mat(shade(c, 0.9 + (i / N) * 0.24)));
    return this;
  }
  /** Greenery that hangs from the ceiling. */
  hanging(x: number, z: number, y: number, s = 1, pot = 0xe9dfcf) {
    const { b, H } = this;
    b.cyl(x, z, 0.006, y + 0.2 * s, H + 0.02, 3, mat(0x6a5a48), null);
    b.lathe(x, z, [[0.05 * s, y], [0.15 * s, y + 0.08 * s], [0.16 * s, y + 0.2 * s]], 10, mat(pot));
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const l = (0.25 + this.r() * 0.55) * s;
      let px = x + Math.cos(a) * 0.12 * s;
      let pz = z + Math.sin(a) * 0.12 * s;
      let py = y + 0.22 * s;
      for (let k = 0; k < 4; k++) {
        b.blob(px, py, pz, 0.055 * s, 0.05 * s, 0.055 * s, 5, 3, mat(this.pick(G)));
        px += Math.cos(a) * 0.025 * s;
        pz += Math.sin(a) * 0.025 * s;
        py -= l / 4;
      }
    }
    return this;
  }
  picture(side: Side, u: number, y: number, w: number, h: number, frame: number, c: number, c2: number, kind = 0) {
    return this.on(side, u, y, () => {
      const { b } = this;
      b.box(-w / 2 - 0.04, -0.04, 0, w / 2 + 0.04, h + 0.04, 0.035, mat(frame));
      b.box(-w / 2, 0, 0.03, w / 2, h, 0.042, mat(0xf4eee2));
      const z = 0.045;
      const q = (x0: number, y0: number, x1: number, y1: number, col: number) => b.quad([x0 * w, y0 * h, z], [x1 * w, y0 * h, z], [x1 * w, y1 * h, z], [x0 * w, y1 * h, z], mat(col));
      if (kind === 0) {
        q(-0.4, 0.1, 0.4, 0.9, c);
        b.push().translate(0.06 * w, 0.56 * h, z + 0.002).rotX(HALF);
        b.disc(0, 0, 0, Math.min(w, h) * 0.2, 14, mat(c2));
        b.pop();
        q(-0.4, 0.1, 0.4, 0.34, shade(c, 0.7));
      } else if (kind === 1) {
        q(-0.4, 0.1, -0.05, 0.9, c);
        q(0.0, 0.1, 0.4, 0.48, c2);
        q(0.0, 0.53, 0.4, 0.9, shade(c, 1.4));
      } else {
        q(-0.42, 0.08, 0.42, 0.92, c);
        for (let i = 0; i < 5; i++) q(-0.34 + i * 0.14, 0.08, -0.25 + i * 0.14, 0.3 + this.r() * 0.5, i % 2 ? c2 : shade(c2, 0.75));
      }
    });
  }
  clock(side: Side, u: number, y: number, r: number, c = 0x2b2622) {
    return this.on(side, u, y, () => {
      const { b } = this;
      b.push().rotX(HALF);
      b.cyl(0, 0, r, 0, 0.05, 20, mat(c));
      b.disc(0, 0.052, 0, r * 0.86, 20, mat(0xf6f0e2));
      b.pop();
      b.box(-0.008, 0, 0.055, 0.008, r * 0.62, 0.062, mat(0x2b2622));
      b.push().rotZ(-1.9);
      b.box(-0.01, 0, 0.055, 0.01, r * 0.44, 0.062, mat(0x2b2622));
      b.pop();
    });
  }
  /** The company sign on a wall. */
  sign(side: Side, u: number, y: number, s: number, bg: number, ink: number) {
    return this.on(side, u, y, () => this.emblem(s, bg, ink));
  }
  /** The sign itself, in the current frame. */
  emblem(s: number, bg: number, ink: number) {
      const { b } = this;
      const r = s * 0.2;
      const pts: [number, number][] = [];
      for (const [cx, cy, a0] of [[s / 2 - r, s / 2 - r, 0], [-s / 2 + r, s / 2 - r, 1], [-s / 2 + r, -s / 2 + r, 2], [s / 2 - r, -s / 2 + r, 3]] as const) {
        for (let i = 0; i <= 4; i++) {
          const a = (a0 + i / 4) * HALF;
          pts.push([cx + Math.cos(a) * r, -(cy + Math.sin(a) * r)]);
        }
      }
      b.push().translate(0, s / 2, 0).rotX(HALF);
      b.extrude(pts, 0.02, 0.09, mat(shade(bg, 0.72)), { top: mat(bg) });
      b.pop();
      const k = s * 0.36;
      b.quad([-k, s / 2 - k, 0.094], [k, s / 2 - k, 0.094], [k, s / 2 + k, 0.094], [-k, s / 2 + k, 0.094], mat(bg, { pat: PAT.LOGO, c2: ink, cw: k * 2, ch: k * 2, seed: 0 }));
  }
  screen(side: Side, u: number, y: number, w: number, h: number, c = 0x16202b, c2 = 0x7fd0c0, pat: number = PAT.SCREEN, em = 0.6) {
    return this.on(side, u, y, () => {
      const { b } = this;
      b.box(-w / 2 - 0.03, -0.03, 0, w / 2 + 0.03, h + 0.03, 0.05, mat(0x1a1c20));
      b.quad([-w / 2, 0, 0.053], [w / 2, 0, 0.053], [w / 2, h, 0.053], [-w / 2, h, 0.053], mat(c, { pat, c2, cw: pat === PAT.LED ? w : w * 0.46, ch: pat === PAT.LED ? h : h / 7, em: pat === PAT.LED ? 0 : em * 0.4, seed: Math.floor(this.r() * 60) }));
    });
  }
  /** A line chart drawn in thin boxes on a screen. */
  graph(side: Side, u: number, y: number, w: number, h: number, c: number, up = true) {
    this.screen(side, u, y, w, h, 0x13202c, 0x13202c, PAT.FLAT, 0.8);
    return this.on(side, u, y, () => {
      const { b } = this;
      let v = up ? 0.2 : 0.75;
      let px = -w * 0.44;
      const N = 14;
      for (let i = 1; i <= N; i++) {
        const nv = Math.min(0.92, Math.max(0.1, v + (this.r() - (up ? 0.36 : 0.62)) * 0.2));
        const x = -w * 0.44 + (w * 0.88 * i) / N;
        b.beam([px, v * h, 0.062], [x, nv * h, 0.062], 0.022, mat(c, { em: 0.9 }));
        px = x;
        v = nv;
      }
      for (const k of [0.25, 0.5, 0.75]) b.box(-w * 0.46, h * k, 0.054, w * 0.46, h * k + 0.008, 0.056, mat(0x35506a, { em: 0.5 }));
    });
  }
  laptop(x: number, y: number, z: number, rot: number, c = 0xc9ced2) {
    const { b } = this;
    b.at(x, y, z, rot, () => {
      b.box(-0.16, 0, -0.11, 0.16, 0.014, 0.11, mat(c));
      b.push().translate(0, 0.012, 0.11).rotX(0.3);
      b.box(-0.16, 0, 0, 0.16, 0.21, 0.012, mat(c));
      b.box(-0.145, 0.015, -0.004, 0.145, 0.195, 0, mat(0x9ed3e6, { em: 0.7 }));
      b.pop();
    });
    return this;
  }
  monitor(x: number, y: number, z: number, rot: number, w = 0.5, c = 0x16202b, c2 = 0x79c9e8) {
    const { b } = this;
    b.at(x, y, z, rot, () => {
      b.box(-0.09, 0, -0.07, 0.09, 0.012, 0.07, mat(0x3b4046));
      b.box(-0.015, 0, -0.03, 0.015, 0.14, -0.01, mat(0x3b4046));
      b.box(-w / 2, 0.11, -0.02, w / 2, 0.11 + w * 0.62, 0.012, mat(0x24282d));
      b.quad([-w / 2 + 0.015, 0.125, 0.014], [w / 2 - 0.015, 0.125, 0.014], [w / 2 - 0.015, 0.095 + w * 0.62, 0.014], [-w / 2 + 0.015, 0.095 + w * 0.62, 0.014], mat(c, { pat: PAT.SCREEN, c2, cw: w * 0.45, ch: w * 0.09, em: 0.3, seed: Math.floor(this.r() * 60) }));
    });
    return this;
  }
  mug(x: number, y: number, z: number, c = 0xffffff) {
    this.b.cyl(x, z, 0.035, y, y + 0.075, 8, mat(c), mat(0x4a2f20), 0.04);
    return this;
  }
  /** Things on a shelf: boxes, jars, bottles. */
  goods(x0: number, x1: number, y: number, z: number, h: number, cols: readonly number[], kind: 'mix' | 'books' | 'jars' = 'mix') {
    const { b } = this;
    let x = x0 + 0.03;
    while (x < x1 - 0.05) {
      const c = this.pick(cols);
      const w = kind === 'books' ? 0.025 + this.r() * 0.035 : 0.07 + this.r() * 0.06;
      const q = h * (0.55 + this.r() * 0.4);
      if (kind === 'books') b.box(x, y, z - 0.09, x + w, y + q, z + 0.07, mat(c));
      else if (kind === 'jars' || this.r() < 0.5) {
        b.cyl(x + w / 2, z, w / 2, y, y + q * 0.8, 8, mat(c));
        b.cyl(x + w / 2, z, w * 0.36, y + q * 0.8, y + q * 0.9, 8, mat(shade(c, 0.6)));
      } else b.box(x, y, z - 0.07, x + w, y + q, z + 0.07, mat(c), { top: mat(shade(c, 1.2)) });
      x += w + (kind === 'books' ? 0.004 : 0.025 + this.r() * 0.05);
      if (kind === 'books' && this.r() < 0.06) x += 0.12;
    }
    return this;
  }
  shelf(side: Side, u: number, y: number, len: number, c: number, cols: readonly number[], h = 0.3, kind: 'mix' | 'books' | 'jars' = 'mix', depth = 0.24) {
    return this.on(side, u, y, () => {
      this.b.box(-len / 2, -0.035, 0, len / 2, 0, depth, mat(c));
      this.goods(-len / 2, len / 2, 0, depth / 2 + 0.01, h, cols, kind);
    });
  }
  bookcase(side: Side, u: number, w: number, h: number, c: number, cols: readonly number[]) {
    return this.on(side, u, 0, () => {
      const { b } = this;
      const n = Math.max(2, Math.round(h / 0.4));
      b.box(-w / 2, 0, 0, w / 2, h, 0.03, mat(shade(c, 0.7)));
      for (const x of [-w / 2, w / 2 - 0.035]) b.box(x, 0, 0, x + 0.035, h, 0.3, mat(c));
      for (let i = 0; i <= n; i++) {
        const y = Math.min(h - 0.035, (h * i) / n);
        b.box(-w / 2, y, 0, w / 2, y + 0.035, 0.3, mat(c));
        if (i < n) this.goods(-w / 2 + 0.05, w / 2 - 0.05, y + 0.035, 0.16, (h / n) * 0.86, cols, this.r() < 0.75 ? 'books' : 'mix');
      }
    });
  }
  counter(x0: number, z0: number, x1: number, z1: number, h: number, body: Mat, top: number, kick = 0x2e2621) {
    const { b } = this;
    b.box(x0 + 0.04, 0, z0 + 0.04, x1 - 0.04, 0.1, z1 - 0.04, mat(kick));
    b.box(x0, 0.1, z0, x1, h - 0.05, z1, body);
    b.box(x0 - 0.04, h - 0.05, z0 - 0.04, x1 + 0.04, h, z1 + 0.04, mat(top));
    return this;
  }
  cabinet(x: number, z: number, rot: number, w: number, h: number, d: number, c: number, rows = 3, knob = 0xc9a24f) {
    const { b } = this;
    b.at(x, 0, z, rot, () => {
      b.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, mat(c), { top: mat(shade(c, 1.15)) });
      for (let i = 0; i < rows; i++) {
        const y0 = 0.05 + ((h - 0.08) * i) / rows;
        const y1 = 0.05 + ((h - 0.08) * (i + 1)) / rows - 0.03;
        b.box(-w / 2 + 0.03, y0, d / 2, w / 2 - 0.03, y1, d / 2 + 0.012, mat(shade(c, 1.09)));
        b.box(-0.05, (y0 + y1) / 2, d / 2 + 0.01, 0.05, (y0 + y1) / 2 + 0.02, d / 2 + 0.03, mat(knob));
      }
    });
    return this;
  }
  desk(x: number, z: number, rot: number, w: number, d: number, c: number, leg: number, o: { screens?: number; lap?: boolean; lamp?: number; drawers?: boolean } = {}) {
    this.both(x, 0, z, rot, (b) => {
      b.box(-w / 2, 0.7, -d / 2, w / 2, 0.74, d / 2, mat(c));
      for (const i of [-1, 1]) b.box(i * (w / 2 - 0.06) - 0.03, 0, -d / 2 + 0.05, i * (w / 2 - 0.06) + 0.03, 0.7, d / 2 - 0.05, mat(leg));
      if (o.drawers) b.box(w / 2 - 0.46, 0.12, -d / 2 + 0.06, w / 2 - 0.08, 0.7, d / 2 - 0.06, mat(shade(c, 0.86)));
    });
    // the person sits on the -z side and looks towards +z; screens face them
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const P = (lx: number, lz: number): [number, number] => [x + cs * lx + sn * lz, z - sn * lx + cs * lz];
    const n = o.screens ?? 0;
    for (let i = 0; i < n; i++) {
      const [px, pz] = P((i - (n - 1) / 2) * 0.54, d * 0.24);
      this.monitor(px, 0.74, pz, rot + Math.PI + (i - (n - 1) / 2) * 0.24, 0.5, 0x16202b, this.pick([0x79c9e8, 0x8fe0a8, 0xf2c46d]));
    }
    if (o.lap) {
      const [px, pz] = P(0, 0.02);
      this.laptop(px, 0.74, pz, rot);
    }
    if (o.lamp) {
      const [px, pz] = P(w / 2 - 0.16, 0.1);
      this.tableLamp(px, 0.74, pz, o.lamp);
    }
    if (this.r() < 0.6) {
      const [px, pz] = P(-w / 2 + 0.16, -0.08);
      this.mug(px, 0.74, pz, this.pick([0xffffff, 0xd9a441, 0x4d7a6d]));
    }
    if (this.r() < 0.7) {
      const [px, pz] = P(-w / 2 + 0.32, 0.12);
      this.b.at(px, 0.74, pz, rot + 0.2, () => this.b.box(-0.1, 0, -0.14, 0.1, 0.02 + this.r() * 0.05, 0.14, mat(0xf4efe2)));
    }
    return this;
  }
  column(x: number, z: number, r: number, c: number, gold = 0) {
    const { b, H } = this;
    b.box(x - r * 1.5, 0, z - r * 1.5, x + r * 1.5, 0.14, z + r * 1.5, mat(gold || shade(c, 0.9)));
    b.lathe(x, z, [[r * 1.3, 0.14], [r * 1.05, 0.26], [r, 0.32], [r * 0.9, H - 0.34], [r * 1.15, H - 0.2], [r * 1.3, H - 0.14]], 14, mat(c));
    b.box(x - r * 1.5, H - 0.14, z - r * 1.5, x + r * 1.5, H, z + r * 1.5, mat(gold || shade(c, 0.9)));
    return this;
  }
  box3(x: number, z: number, w: number, h: number, d: number, c: number, rot = 0, y = 0) {
    this.b.at(x, y, z, rot, () => {
      this.b.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, mat(c), { top: mat(shade(c, 1.12)) });
      this.b.box(-w * 0.06, 0, d / 2, w * 0.06, h, d / 2 + 0.004, mat(shade(c, 0.86)));
    });
    return this;
  }

  // ---------- people ----------
  figure(x: number, z: number, yaw: number, o: Partial<Figure> & { role?: 'barista' | 'suit' | 'work' | 'crew' | 'desk'; brand?: number } = {}): Figure {
    const r = this.r;
    const hair = r() < 0.5 ? this.pick([0, 0, 7, 3, 5]) : this.pick([1, 2, 6, 1]);
    const top = this.pick(TOPS);
    const bot = this.pick(BOTTOMS);
    const f: Figure = {
      x, y: 0, z, yaw, pose: 0, item: 0, scale: 0.97 + r() * 0.07, ph: r() * 9,
      hair, outfit: this.pick([0, 0, 0, 1, 7, 4, 2, 6]),
      cols: [this.pick(SKIN), this.pick(HAIR), top, bot, this.pick(SHOES)],
    };
    if (o.role === 'barista') {
      f.outfit = 3;
      f.cols = [f.cols[0], f.cols[1], 0xf1ece1, 0x2f3b4c, o.brand ?? 0x3f5d4b];
    } else if (o.role === 'suit') {
      f.outfit = this.pick([2, 2, 7]);
      const c = this.pick([0x2c2f36, 0x33475b, 0x4a4038, 0x59636b, 0x3d2f3b]);
      f.cols = [f.cols[0], f.cols[1], c, c, 0x26221f];
    } else if (o.role === 'work') {
      f.outfit = 5;
      f.hair = 4;
      f.cols = [f.cols[0], f.cols[1], o.brand ?? 0xd9822b, 0x2f3b4c, 0xf4d03a];
    } else if (o.role === 'crew') {
      f.outfit = this.pick([2, 7]);
      f.hair = r() < 0.5 ? 2 : f.hair;
      f.cols = [f.cols[0], f.cols[1], o.brand ?? 0x33475b, shade(o.brand ?? 0x33475b, 0.8), 0x26221f];
    } else if (o.role === 'desk') {
      f.outfit = this.pick([0, 6, 7, 2, 0]);
    }
    const { role, brand, ...rest } = o;
    Object.assign(f, rest);
    this.people.push(f);
    return f;
  }
  prop(model: string, x: number, z: number, yaw: number, cols: number[], o: Partial<Prop> = {}) {
    this.props.push({ model, x, y: 0, z, yaw, scale: 1, cols, ...o });
    return this;
  }
}
function gaps(len: number, holes: Hole[]): [number, number][] {
  const out: [number, number][] = [];
  let a = 0;
  for (const h of [...holes].sort((x, y) => x.u - y.u)) {
    if (h.u > a) out.push([a, h.u]);
    a = Math.max(a, h.u + h.w);
  }
  if (a < len) out.push([a, len]);
  return out;
}
