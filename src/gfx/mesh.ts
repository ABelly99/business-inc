/** Mesh building. Everything in the game world is modelled in code with these primitives. */

export type V3 = [number, number, number];
export type P2 = [number, number];

/** Surface patterns, drawn procedurally in the fragment shader so they stay crisp at any zoom. */
export const PAT = {
  FLAT: 0,
  WIN: 1,
  RIBBON: 2,
  CURTAIN: 3,
  PIERS: 4,
  ARCH: 5,
  SHOP: 6,
  BRICK: 7,
  PLANKS: 8,
  TILES: 9,
  ROAD: 10,
  ZEBRA: 11,
  GRASS: 12,
  WATER: 13,
  PAVEMENT: 14,
  ROOF: 15,
  STRIPES: 16,
  BALCONY: 17,
  LED: 18,
  HAZARD: 19,
  CORRUGATED: 20,
  STONE: 21,
  SCREEN: 22,
  HERRINGBONE: 23,
  TERRAZZO: 24,
  WALLPAPER: 25,
  FAN: 26,
  RUNWAY: 27,
  LOGO: 28,
} as const;

export interface Mat {
  /** base colour 0xRRGGBB */
  c: number;
  /** secondary colour (glass, lines) */
  c2?: number;
  pat?: number;
  /** cell size in world units */
  cw?: number;
  ch?: number;
  /** fill ratio of a cell, 0..1 */
  fx?: number;
  fy?: number;
  seed?: number;
  /** self-illumination 0..1 */
  em?: number;
  /** chance that a window is lit at night 0..1 */
  lit?: number;
}

export interface BoxOpts {
  /** faces to skip, any of 't' 'b' 'l' (+z) 'r' (+x) 'L' (-z) 'R' (-x) */
  skip?: string;
  top?: Mat;
  left?: Mat;
  right?: Mat;
  /** include the bottom face */
  bottom?: boolean;
}

const STRIDE = 44;
export const VERTEX_STRIDE = STRIDE;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export const mat = (c: number, o: Partial<Mat> = {}): Mat => ({ c, ...o });

export function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}
export function mixColor(a: number, b: number, t: number): number {
  const f = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}

/** 2D polygon triangulation by ear clipping. Points in any winding; returns index triples. */
export function triangulate(p: P2[]): number[] {
  const n = p.length;
  const V: number[] = [];
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = p[i];
    const b = p[(i + 1) % n];
    area += a[0] * b[1] - b[0] * a[1];
  }
  for (let i = 0; i < n; i++) V.push(area > 0 ? i : n - 1 - i);
  const out: number[] = [];
  const cr = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (V.length > 2 && guard++ < 4000) {
    let cut = false;
    for (let i = 0; i < V.length; i++) {
      const ia = V[(i + V.length - 1) % V.length];
      const ib = V[i];
      const ic = V[(i + 1) % V.length];
      const a = p[ia];
      const b = p[ib];
      const c = p[ic];
      if (cr(a, b, c) <= 1e-9) continue;
      let ok = true;
      for (const j of V) {
        if (j === ia || j === ib || j === ic) continue;
        const q = p[j];
        if (cr(a, b, q) >= -1e-9 && cr(b, c, q) >= -1e-9 && cr(c, a, q) >= -1e-9) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      out.push(ia, ib, ic);
      V.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) V.pop();
  }
  return out;
}

export class MeshBuilder {
  private ab = new ArrayBuffer(STRIDE * 8192);
  private f32 = new Float32Array(this.ab);
  private i8 = new Int8Array(this.ab);
  private u8 = new Uint8Array(this.ab);
  private u16 = new Uint16Array(this.ab);
  private ib = new Uint32Array(16384);
  nv = 0;
  ni = 0;
  /** building id written to each vertex; animated through a small data texture */
  bld = 0;
  /** instancing slots for people, cars and trees: colour slot, bone, variant group, variant mask */
  slot = 0;
  bone = 0;
  group = 0;
  mask = 0;

  private T: number[] | null = null;
  private stack: (number[] | null)[] = [];

  push() {
    this.stack.push(this.T);
    return this;
  }
  pop() {
    this.T = this.stack.pop() ?? null;
    return this;
  }
  private mul(m: number[]) {
    const t = this.T;
    if (!t) {
      this.T = m;
      return this;
    }
    const r = new Array(12);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 4; j++) {
        r[i * 4 + j] =
          t[i * 4] * m[j] + t[i * 4 + 1] * m[4 + j] + t[i * 4 + 2] * m[8 + j] + (j === 3 ? t[i * 4 + 3] : 0);
      }
    }
    this.T = r;
    return this;
  }
  translate(x: number, y: number, z: number) {
    return this.mul([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]);
  }
  rotY(a: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return this.mul([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]);
  }
  rotX(a: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return this.mul([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]);
  }
  rotZ(a: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return this.mul([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]);
  }
  scale(x: number, y = x, z = x) {
    return this.mul([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]);
  }
  /** Run a drawing function in a local frame placed at x,y,z and rotated around the vertical axis. */
  at(x: number, y: number, z: number, rot: number, fn: () => void) {
    this.push().translate(x, y, z);
    if (rot) this.rotY(rot);
    fn();
    return this.pop();
  }

  private grow(v: number, i: number) {
    if ((this.nv + v) * STRIDE > this.ab.byteLength) {
      let size = this.ab.byteLength;
      while ((this.nv + v) * STRIDE > size) size *= 2;
      const nb = new ArrayBuffer(size);
      new Uint8Array(nb).set(this.u8);
      this.ab = nb;
      this.f32 = new Float32Array(nb);
      this.i8 = new Int8Array(nb);
      this.u8 = new Uint8Array(nb);
      this.u16 = new Uint16Array(nb);
    }
    if (this.ni + i > this.ib.length) {
      const nb = new Uint32Array(this.ib.length * 2 + i);
      nb.set(this.ib);
      this.ib = nb;
    }
  }

  /** Append one vertex; position and normal are transformed by the current frame. */
  vert(p: V3, n: V3, u: number, v: number, m: Mat): number {
    this.grow(1, 0);
    const T = this.T;
    let [x, y, z] = p;
    let [nx, ny, nz] = n;
    if (T) {
      const X = T[0] * x + T[1] * y + T[2] * z + T[3];
      const Y = T[4] * x + T[5] * y + T[6] * z + T[7];
      const Z = T[8] * x + T[9] * y + T[10] * z + T[11];
      x = X;
      y = Y;
      z = Z;
      const NX = T[0] * nx + T[1] * ny + T[2] * nz;
      const NY = T[4] * nx + T[5] * ny + T[6] * nz;
      const NZ = T[8] * nx + T[9] * ny + T[10] * nz;
      const l = Math.hypot(NX, NY, NZ) || 1;
      nx = NX / l;
      ny = NY / l;
      nz = NZ / l;
    }
    const o = this.nv * STRIDE;
    const f = o >> 2;
    this.f32[f] = x;
    this.f32[f + 1] = y;
    this.f32[f + 2] = z;
    this.i8[o + 12] = Math.round(nx * 127);
    this.i8[o + 13] = Math.round(ny * 127);
    this.i8[o + 14] = Math.round(nz * 127);
    this.i8[o + 15] = 127;
    this.f32[f + 4] = u;
    this.f32[f + 5] = v;
    const { c } = m;
    const c2 = m.c2 ?? c;
    const b = this.u8;
    b[o + 24] = (c >> 16) & 255;
    b[o + 25] = (c >> 8) & 255;
    b[o + 26] = c & 255;
    b[o + 27] = Math.round((m.em ?? 0) * 255);
    b[o + 28] = (c2 >> 16) & 255;
    b[o + 29] = (c2 >> 8) & 255;
    b[o + 30] = c2 & 255;
    b[o + 31] = Math.round((m.lit ?? 0) * 255);
    b[o + 32] = m.pat ?? 0;
    b[o + 33] = (m.seed ?? 0) & 255;
    b[o + 34] = Math.round((m.fx ?? 0.5) * 255);
    b[o + 35] = Math.round((m.fy ?? 0.5) * 255);
    const h = o >> 1;
    this.u16[h + 18] = Math.min(65535, Math.round((m.cw ?? 1) * 256));
    this.u16[h + 19] = Math.min(65535, Math.round((m.ch ?? 1) * 256));
    if (this.slot || this.bone || this.group) {
      b[o + 40] = this.slot;
      b[o + 41] = this.bone;
      b[o + 42] = this.group;
      b[o + 43] = this.mask;
    } else {
      this.u16[h + 20] = this.bld;
      this.u16[h + 21] = 0;
    }
    return this.nv++;
  }

  private idx3(a: number, b: number, c: number) {
    this.grow(0, 3);
    this.ib[this.ni++] = a;
    this.ib[this.ni++] = b;
    this.ib[this.ni++] = c;
  }

  /** Flat quad, corners counter-clockwise seen from outside. UVs run a(0,0) b(w,0) c(w,h) d(0,h). */
  quad(a: V3, b: V3, c: V3, d: V3, m: Mat, uw?: number, uh?: number) {
    const n = norm(cross(sub(b, a), sub(d, a)));
    const w = uw ?? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const h = uh ?? Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const mm = fitted(m, w, h);
    const i0 = this.vert(a, n, 0, 0, mm);
    const i1 = this.vert(b, n, w, 0, mm);
    const i2 = this.vert(c, n, w, h, mm);
    const i3 = this.vert(d, n, 0, h, mm);
    this.idx3(i0, i1, i2);
    this.idx3(i0, i2, i3);
    return this;
  }
  /** Quad with given texture coordinates, so that a pattern runs on across neighbours; colours may fade upwards. */
  face(a: V3, b: V3, c: V3, d: V3, m: Mat, uv: [number, number, number, number], up: Mat = m) {
    const n = norm(cross(sub(b, a), sub(d, a)));
    const [u0, v0, u1, v1] = uv;
    const i0 = this.vert(a, n, u0, v0, m);
    const i1 = this.vert(b, n, u1, v0, m);
    const i2 = this.vert(c, n, u1, v1, up);
    const i3 = this.vert(d, n, u0, v1, up);
    this.idx3(i0, i1, i2);
    this.idx3(i0, i2, i3);
    return this;
  }
  /** Quad drawn on both sides (thin things like flags and awnings). */
  quad2(a: V3, b: V3, c: V3, d: V3, m: Mat) {
    return this.quad(a, b, c, d, m).quad(b, a, d, c, m);
  }
  tri(a: V3, b: V3, c: V3, m: Mat) {
    const n = norm(cross(sub(b, a), sub(c, a)));
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const i0 = this.vert(a, n, 0, 0, m);
    const i1 = this.vert(b, n, w, 0, m);
    const i2 = this.vert(c, n, w * 0.5, Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), m);
    this.idx3(i0, i1, i2);
    return this;
  }
  tri2(a: V3, b: V3, c: V3, m: Mat) {
    return this.tri(a, b, c, m).tri(a, c, b, m);
  }

  /** Axis-aligned box in the current frame. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: Mat, o: BoxOpts = {}) {
    const s = o.skip ?? '';
    const l = o.left ?? m;
    const r = o.right ?? m;
    if (!s.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], o.top ?? m);
    if (!s.includes('l')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], l);
    if (!s.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], r);
    if (!s.includes('L')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], l);
    if (!s.includes('R')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], r);
    if (o.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], m);
    return this;
  }
  /** Box given by centre-bottom and size. */
  cbox(cx: number, y0: number, cz: number, w: number, h: number, d: number, m: Mat, o: BoxOpts = {}) {
    return this.box(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, m, o);
  }

  /** Flat polygon at height y. */
  poly(pts: P2[], y: number, m: Mat, up = true) {
    const t = triangulate(pts);
    const n: V3 = [0, up ? 1 : -1, 0];
    const base = this.nv;
    for (const [x, z] of pts) this.vert([x, y, z], n, x, z, m);
    for (let i = 0; i < t.length; i += 3) {
      if (up) this.idx3(base + t[i], base + t[i + 2], base + t[i + 1]);
      else this.idx3(base + t[i], base + t[i + 1], base + t[i + 2]);
    }
    return this;
  }
  /** Extruded polygon with outward walls. */
  extrude(pts: P2[], y0: number, y1: number, m: Mat, o: { top?: Mat | null; smooth?: boolean } = {}) {
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    // Walk the outline so that walls face outwards (x right, z towards viewer).
    const P = area < 0 ? pts : [...pts].reverse();
    for (let i = 0; i < P.length; i++) {
      const a = P[i];
      const b = P[(i + 1) % P.length];
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], m);
    }
    if (o.top !== null) this.poly(pts, y1, o.top ?? m);
    return this;
  }

  /** Surface of revolution around a vertical axis. profile = [radius, y] from bottom to top. */
  lathe(
    cx: number,
    cz: number,
    profile: P2[],
    seg: number,
    m: Mat,
    o: { sx?: number; sz?: number; flat?: boolean; a0?: number } = {},
  ) {
    const sx = o.sx ?? 1;
    const sz = o.sz ?? 1;
    const a0 = o.a0 ?? 0;
    for (let j = 0; j < profile.length - 1; j++) {
      const [r0, y0] = profile[j];
      const [r1, y1] = profile[j + 1];
      const dr = r1 - r0;
      const dy = y1 - y0;
      const len = Math.hypot(dr, dy) || 1;
      const ny = -dr / len;
      const nr = dy / len;
      const circ = 2 * Math.PI * Math.max(r0, r1);
      const mm = fitted(m, circ, len);
      const base = this.nv;
      for (let i = 0; i <= seg; i++) {
        const a = a0 + (i / seg) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = -Math.sin(a);
        const n: V3 = norm([(nr * ca) / sx, ny, (nr * sa) / sz]);
        const u = (i / seg) * circ;
        this.vert([cx + ca * r0 * sx, y0, cz + sa * r0 * sz], n, u, 0, mm);
        this.vert([cx + ca * r1 * sx, y1, cz + sa * r1 * sz], n, u, len, mm);
      }
      for (let i = 0; i < seg; i++) {
        const a = base + i * 2;
        if (r0 > 1e-6) this.idx3(a, a + 2, a + 3);
        if (r1 > 1e-6) this.idx3(a, a + 3, a + 1);
      }
    }
    return this;
  }
  cyl(cx: number, cz: number, r: number, y0: number, y1: number, seg: number, m: Mat, top?: Mat | null, rTop = r) {
    this.lathe(
      cx,
      cz,
      [
        [r, y0],
        [rTop, y1],
      ],
      seg,
      m,
    );
    if (top !== null && rTop > 0) this.disc(cx, y1, cz, rTop, seg, top ?? m);
    return this;
  }
  disc(cx: number, y: number, cz: number, r: number, seg: number, m: Mat, sx = 1, sz = 1) {
    const base = this.nv;
    this.vert([cx, y, cz], [0, 1, 0], 0, 0, m);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const x = Math.cos(a) * r * sx;
      const z = -Math.sin(a) * r * sz;
      this.vert([cx + x, y, cz + z], [0, 1, 0], x, z, m);
    }
    for (let i = 0; i < seg; i++) this.idx3(base, base + 1 + i, base + 2 + i);
    return this;
  }
  /** Ellipsoid blob; low segment counts give the faceted tree look. */
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, seg: number, rings: number, m: Mat) {
    const prof: P2[] = [];
    for (let i = 0; i <= rings; i++) {
      const t = -Math.PI / 2 + (i / rings) * Math.PI;
      prof.push([Math.max(0, Math.cos(t)), cy + Math.sin(t) * ry]);
    }
    const base = this.nv;
    for (let j = 0; j <= rings; j++) {
      const t = -Math.PI / 2 + (j / rings) * Math.PI;
      const cr = Math.cos(t);
      const sr = Math.sin(t);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const n = norm([(Math.cos(a) * cr) / rx, sr / ry, (-Math.sin(a) * cr) / rz]);
        this.vert([cx + Math.cos(a) * cr * rx, cy + sr * ry, cz - Math.sin(a) * cr * rz], n, i, j, m);
      }
    }
    const w = seg + 1;
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < seg; i++) {
        const a = base + j * w + i;
        if (j > 0) this.idx3(a, a + 1, a + w + 1);
        if (j < rings - 1) this.idx3(a, a + w + 1, a + w);
      }
    }
    return this;
  }

  /** Square beam between two points (lattices, cables, railings). */
  beam(a: V3, b: V3, t: number, m: Mat, t2 = t) {
    const d = norm(sub(b, a));
    const up: V3 = Math.abs(d[1]) > 0.94 ? [1, 0, 0] : [0, 1, 0];
    const s = norm(cross(d, up));
    const u = norm(cross(s, d));
    const h = t / 2;
    const h2 = t2 / 2;
    const P = (o: V3, i: number, j: number, hh: number): V3 => [
      o[0] + s[0] * i * hh + u[0] * j * hh,
      o[1] + s[1] * i * hh + u[1] * j * hh,
      o[2] + s[2] * i * hh + u[2] * j * hh,
    ];
    const c: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let k = 0; k < 4; k++) {
      const p = c[k];
      const q = c[(k + 1) % 4];
      this.quad(P(a, q[0], q[1], h), P(a, p[0], p[1], h), P(b, p[0], p[1], h2), P(b, q[0], q[1], h2), m);
    }
    return this;
  }

  /** Gable roof over a rectangle; ridge runs along x or z. */
  gable(x0: number, z0: number, x1: number, z1: number, y: number, h: number, m: Mat, axis: 'x' | 'z', wall?: Mat, ov = 0.4) {
    if (axis === 'x') {
      const zc = (z0 + z1) / 2;
      const a: V3 = [x0 - ov, y, z1 + ov];
      const b: V3 = [x1 + ov, y, z1 + ov];
      const r0: V3 = [x0 - ov, y + h, zc];
      const r1: V3 = [x1 + ov, y + h, zc];
      this.quad(a, b, r1, r0, m);
      this.quad([x1 + ov, y, z0 - ov], [x0 - ov, y, z0 - ov], r0, r1, m);
      if (wall) {
        this.tri([x1, y, z1], [x1, y, z0], [x1, y + h, zc], wall);
        this.tri([x0, y, z0], [x0, y, z1], [x0, y + h, zc], wall);
      }
    } else {
      const xc = (x0 + x1) / 2;
      const r0: V3 = [xc, y + h, z0 - ov];
      const r1: V3 = [xc, y + h, z1 + ov];
      this.quad([x1 + ov, y, z1 + ov], [x1 + ov, y, z0 - ov], r0, r1, m);
      this.quad([x0 - ov, y, z0 - ov], [x0 - ov, y, z1 + ov], r1, r0, m);
      if (wall) {
        this.tri([x0, y, z1], [x1, y, z1], [xc, y + h, z1], wall);
        this.tri([x1, y, z0], [x0, y, z0], [xc, y + h, z0], wall);
      }
    }
    return this;
  }
  /** Four-sided sloped roof, optionally flat on top (mansard / hip / pyramid). */
  hip(x0: number, z0: number, x1: number, z1: number, y: number, h: number, ix: number, iz: number, m: Mat, top?: Mat) {
    const X0 = x0 + ix;
    const X1 = x1 - ix;
    const Z0 = z0 + iz;
    const Z1 = z1 - iz;
    const t = y + h;
    this.quad([x0, y, z1], [x1, y, z1], [X1, t, Z1], [X0, t, Z1], m);
    this.quad([x1, y, z1], [x1, y, z0], [X1, t, Z0], [X1, t, Z1], m);
    this.quad([x1, y, z0], [x0, y, z0], [X0, t, Z0], [X1, t, Z0], m);
    this.quad([x0, y, z0], [x0, y, z1], [X0, t, Z1], [X0, t, Z0], m);
    if (X1 - X0 > 0.01 && Z1 - Z0 > 0.01) this.quad([X0, t, Z1], [X1, t, Z1], [X1, t, Z0], [X0, t, Z0], top ?? m);
    return this;
  }

  /** x0,y0,z0,x1,y1,z1 of everything added so far */
  bounds(): [number, number, number, number, number, number] {
    const r: [number, number, number, number, number, number] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = 0; i < this.nv; i++) {
      const o = (i * STRIDE) >> 2;
      for (let k = 0; k < 3; k++) {
        const v = this.f32[o + k];
        if (v < r[k]) r[k] = v;
        if (v > r[k + 3]) r[k + 3] = v;
      }
    }
    return r;
  }

  vertexData() {
    return new Uint8Array(this.ab, 0, this.nv * STRIDE);
  }
  indexData() {
    return this.ib.subarray(0, this.ni);
  }
}

/** Adjust a repeating cell so a whole number fits on the face. */
function fitted(m: Mat, w: number, h: number): Mat {
  const p = m.pat ?? 0;
  if (
    p === PAT.WIN ||
    p === PAT.RIBBON ||
    p === PAT.CURTAIN ||
    p === PAT.PIERS ||
    p === PAT.ARCH ||
    p === PAT.BALCONY ||
    p === PAT.SHOP
  ) {
    const cw = m.cw ?? 1;
    const ch = m.ch ?? 1;
    return { ...m, cw: w / Math.max(1, Math.round(w / cw)), ch: h / Math.max(1, Math.round(h / ch)) };
  }
  if (p === PAT.STRIPES) return { ...m, cw: w / Math.max(1, Math.round(w / (m.cw ?? 1))) };
  return m;
}
