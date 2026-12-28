/** What people collect once they have money. Every piece stands on the origin and looks to +z. */
import { mat, PAT, shade } from '../gfx/mesh';
import { HALF, type Room } from './kit';

/** half the width a piece needs, in metres; wall pieces hang */
export const REACH: Record<string, number> = { plant: 0.5, bike: 0.92, record: 0.62, machine: 0.5, scope: 0.55, dog: 0.55, piano: 1.15, chess: 0.6, roadster: 2.05, aquarium: 1.0, painting: 1.15, dino: 1.25, statue: 0.62, yacht: 0.95, jet: 0.95, capsule: 1.25 };
export const HANGS = new Set(['painting']);
const BRASS = 0xc79a45;

export function piano(s: Room, x: number, z: number, rot: number, k = 1) {
  const { b } = s;
  b.push().translate(x, 0, z).rotY(rot).scale(k);
  b.extrude([[-0.75, -0.7], [0.75, -0.7], [0.75, 0.3], [0.35, 1.0], [-0.25, 1.15], [-0.75, 0.75]], 0.62, 0.9, mat(0x2a2c32), { top: mat(0x43464e) });
  for (const [i, j] of [[-0.6, -0.5], [0.6, -0.5], [-0.3, 0.9]]) b.cyl(i, j, 0.045, 0, 0.62, 7, mat(0x2a2c32), null);
  b.box(-0.7, 0.66, -0.94, 0.7, 0.72, -0.7, mat(0xf4f0e6));
  for (let i = 0; i < 20; i++) if (i % 7 !== 2 && i % 7 !== 6) b.box(-0.66 + i * 0.068, 0.72, -0.82, -0.63 + i * 0.068, 0.74, -0.7, mat(0x17181b));
  b.push().translate(-0.72, 0.9, 0.2).rotZ(0.75);
  b.box(0, 0, -0.85, 1.4, 0.03, 0.85, mat(0x34373e));
  b.pop().pop();
}
const plinth = (s: Room, r: number, h: number, c = 0xf1ece2) => s.b.box(-r, 0, -r, r, h, r, mat(c), { top: mat(shade(c, 1.06)) });
const wheel = (s: Room, x: number, y: number, z: number, r: number, w: number, c: number, hub: number) => {
  s.b.push().translate(x, y, z).rotZ(HALF);
  s.b.cyl(0, 0, r, -w / 2, w / 2, 18, mat(c), mat(c)).cyl(0, 0, r * 0.62, -w / 2 - 0.012, w / 2 + 0.012, 14, mat(hub), mat(hub));
  s.b.pop();
};
const DRAW: Record<string, (s: Room) => void> = {
  bike: (s) => {
    const { b } = s;
    const f = mat(0x2f7a78);
    for (const x of [-0.52, 0.52]) {
      b.push().translate(x, 0.34, 0).rotX(HALF);
      b.lathe(0, 0, [[0.3, -0.018], [0.34, -0.018], [0.34, 0.018], [0.3, 0.018], [0.3, -0.018]], 20, mat(0x26282b));
      for (let i = 0; i < 6; i++) b.beam([0, 0, 0], [Math.cos(i * 1.047) * 0.3, 0, Math.sin(i * 1.047) * 0.3], 0.008, mat(0xb8bfc3));
      b.pop();
    }
    b.beam([-0.52, 0.34, 0], [-0.08, 0.36, 0], 0.03, f).beam([-0.08, 0.36, 0], [-0.2, 0.86, 0], 0.034, f).beam([-0.52, 0.34, 0], [-0.18, 0.78, 0], 0.024, f).beam([-0.08, 0.36, 0], [0.36, 0.78, 0], 0.036, f).beam([-0.18, 0.78, 0], [0.35, 0.84, 0], 0.034, f).beam([0.33, 0.95, 0], [0.52, 0.34, 0], 0.032, f);
    b.beam([0.34, 0.98, -0.25], [0.34, 0.98, 0.25], 0.026, mat(0xb8bfc3)).cbox(-0.21, 0.88, 0, 0.26, 0.05, 0.14, mat(0x7a4a2c)).cbox(0.55, 0.86, 0, 0.26, 0.2, 0.3, mat(0xc69a62));
  },
  record: (s) => {
    const { b } = s;
    b.box(-0.6, 0.14, -0.22, 0.6, 0.62, 0.22, mat(0x9a6239), { top: mat(0xb27a4b) }).box(-0.56, 0.18, 0.2, -0.02, 0.58, 0.225, mat(0x5b3826));
    for (const x of [-0.5, 0.5]) for (const z of [-0.15, 0.15]) b.cyl(x, z, 0.02, 0, 0.14, 6, mat(BRASS), null);
    for (let i = 0; i < 11; i++) b.box(-0.53 + i * 0.045, 0.2, 0.05, -0.5 + i * 0.045, 0.54, 0.24, mat(s.pick([0xc23b3b, 0xe7dcc3, 0x2f5f8f, 0xd9a441, 0x3f6f62, 0x26282b])));
    b.box(-0.28, 0.62, -0.17, 0.22, 0.7, 0.17, mat(0x3a3f45)).cyl(-0.05, 0, 0.15, 0.7, 0.715, 22, mat(0x17181b), mat(0x1d1f22)).cyl(-0.05, 0, 0.05, 0.715, 0.72, 12, mat(0xc23b3b)).beam([0.17, 0.74, -0.12], [0.03, 0.73, 0.06], 0.015, mat(0xd9dddf));
    b.lathe(0.42, 0, [[0.02, 0.64], [0.03, 0.8], [0.07, 0.92], [0.2, 1.1]], 14, mat(BRASS));
  },
  machine: (s) => {
    const { b } = s;
    b.box(-0.45, 0, -0.26, 0.45, 0.82, 0.26, mat(0x3f5a4e), { top: mat(0xf4efe6) }).box(-0.42, 0.08, 0.26, 0.0, 0.76, 0.275, mat(0x4a685b)).box(0.02, 0.08, 0.26, 0.42, 0.76, 0.275, mat(0x4a685b));
    b.box(-0.24, 0.84, -0.18, 0.24, 0.9, 0.2, mat(0xb8bfc3)).cyl(0, -0.03, 0.13, 0.9, 1.3, 18, mat(BRASS), null).lathe(0, -0.03, [[0.13, 1.3], [0.08, 1.4], [0.02, 1.43], [0.035, 1.47], [0, 1.52]], 18, mat(BRASS));
    b.cbox(0, 1.12, 0.12, 0.08, 0.12, 0.14, mat(0xd9dddf)).beam([0, 1.16, 0.15], [0.02, 1.5, 0.26], 0.03, mat(0xd9dddf)).blob(0.02, 1.52, 0.27, 0.035, 0.05, 0.035, 8, 5, mat(0x5b3826)).cyl(0, 0.15, 0.035, 0.9, 0.96, 10, mat(0xffffff), mat(0x4a2f20));
  },
  scope: (s) => {
    const { b } = s;
    for (const a of [0.4, 2.5, 4.6]) b.beam([0, 1.12, 0], [Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42], 0.035, mat(0x7a4a2c));
    b.cyl(0, 0, 0.05, 1.08, 1.2, 10, mat(BRASS));
    b.push().translate(0, 1.26, 0).rotX(HALF - 0.42);
    b.cyl(0, 0, 0.075, -0.1, 0.62, 14, mat(0xd2a54b), null).cyl(0, 0, 0.055, -0.45, -0.1, 12, mat(shade(BRASS, 0.85)), null).cyl(0, 0, 0.085, 0.58, 0.65, 14, mat(shade(BRASS, 1.1)), mat(0x26323c)).cyl(0, 0, 0.035, -0.55, -0.45, 10, mat(0x26282b));
    b.pop();
  },
  dog: (s) => {
    const { b } = s;
    const f = mat(0xc08a52);
    const l = mat(0xf0e4cf);
    b.cyl(0, 0, 0.46, 0, 0.09, 20, mat(0x46606a)).cyl(0, 0, 0.36, 0.09, 0.1, 20, mat(0x8fa9ab));
    b.blob(-0.05, 0.24, 0, 0.3, 0.15, 0.17, 12, 8, f).blob(0.27, 0.33, 0.08, 0.13, 0.12, 0.12, 10, 7, f).blob(0.4, 0.29, 0.13, 0.07, 0.055, 0.06, 8, 5, l).blob(0.46, 0.31, 0.15, 0.02, 0.02, 0.02, 6, 4, mat(0x26282b));
    b.blob(0.22, 0.37, -0.03, 0.04, 0.1, 0.05, 7, 5, mat(0x7a4f2b)).blob(0.24, 0.37, 0.19, 0.04, 0.1, 0.05, 7, 5, mat(0x7a4f2b));
    b.blob(0.2, 0.14, 0.2, 0.18, 0.045, 0.05, 8, 5, l).blob(-0.32, 0.18, 0.12, 0.17, 0.045, 0.05, 8, 5, f).cyl(0.2, 0.06, 0.1, 0.27, 0.3, 10, mat(0xb8332f));
  },
  chess: (s) => {
    const { b } = s;
    b.box(-0.4, 0.66, -0.4, 0.4, 0.72, 0.4, mat(0xe9e2d6, { pat: PAT.TILES, c2: 0x4a4e53, cw: 0.1, ch: 0.1, fx: 1 })).lathe(0, 0, [[0.24, 0], [0.24, 0.04], [0.06, 0.1], [0.05, 0.56], [0.16, 0.66]], 14, mat(0x4a4e53));
    for (let i = 0; i < 8; i++) for (const [z, c] of [[-0.35, 0xf4efe6], [-0.25, 0xf4efe6], [0.25, 0x33373c], [0.35, 0x33373c]] as const) {
      const back = Math.abs(z) > 0.3;
      if ((i * 7 + (back ? 3 : 0)) % 5 === 0 && !back) continue;
      const x = -0.35 + i * 0.1;
      b.lathe(x, z, [[0.032, 0.72], [0.014, 0.745], [0.012, back ? 0.83 : 0.775], [0.02, back ? 0.85 : 0.79], [0, back ? 0.88 : 0.81]], 7, mat(c));
    }
    b.lathe(0.05, 0.05, [[0.032, 0.72], [0.014, 0.745], [0.012, 0.775], [0.02, 0.79], [0, 0.81]], 7, mat(0xf4efe6));
  },
  roadster: (s) => {
    const { b } = s;
    const c = 0xa8262c;
    const body = mat(c);
    const chrome = mat(0xd9dee1);
    const side = (z: number) => [[-1.75, 0.42, z], [-1.5, 0.3, z], [1.55, 0.3, z], [1.82, 0.45, z], [1.7, 0.62, z], [0.55, 0.74, z], [0.4, 0.68, z], [-0.55, 0.68, z], [-0.75, 0.78, z], [-1.45, 0.72, z]] as [number, number, number][];
    const [p, q] = [side(0.62), side(-0.62)];
    for (let i = 1; i < p.length - 1; i++) b.tri(p[0], p[i], p[i + 1], body).tri(q[0], q[i + 1], q[i], body);
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length;
      b.quad(p[j], p[i], q[i], q[j], i === 6 ? mat(0x3a211a) : body);
    }
    for (const x of [-1.12, 1.12]) for (const z of [-0.66, 0.66]) {
      b.push().translate(x, 0.33, z).rotY(HALF);
      wheel(s, 0, 0, 0, 0.32, 0.17, 0x1f2124, 0xd9dee1);
      b.pop();
      b.blob(x, 0.5, z * 0.98, 0.47, 0.22, 0.14, 12, 6, body);
    }
    b.box(-0.5, 0.66, -0.5, 0.36, 0.7, 0.5, mat(0x3a211a));
    for (const z of [-0.27, 0.27]) b.box(-0.42, 0.62, z - 0.2, -0.02, 0.78, z + 0.2, mat(0xd8b98f)).box(-0.55, 0.62, z - 0.2, -0.4, 1.06, z + 0.2, mat(0xd8b98f));
    b.beam([0.52, 0.74, -0.5], [0.38, 1.08, -0.5], 0.025, chrome).beam([0.52, 0.74, 0.5], [0.38, 1.08, 0.5], 0.025, chrome).beam([0.38, 1.08, -0.5], [0.38, 1.08, 0.5], 0.025, chrome);
    s.g.quad([0.52, 0.74, 0.5], [0.52, 0.74, -0.5], [0.38, 1.08, -0.5], [0.38, 1.08, 0.5], mat(0xd6eef2, { em: 0.4 }));
    b.box(1.76, 0.3, -0.62, 1.88, 0.37, 0.62, chrome).box(-1.84, 0.34, -0.6, -1.72, 0.41, 0.6, chrome).box(1.76, 0.42, -0.26, 1.83, 0.58, 0.26, mat(0x33383d));
    for (const z of [-0.46, 0.46]) s.n.blob(1.7, 0.6, z, 0.11, 0.1, 0.1, 10, 7, mat(0xfff3cf, { em: 0.7 }));
    b.beam([0.3, 0.88, 0.27], [0.42, 0.78, 0.27], 0.02, mat(0x26282b));
  },
  aquarium: (s) => {
    const { b, n } = s;
    b.box(-0.95, 0, -0.25, 0.95, 0.72, 0.25, mat(0x2b3a42), { top: mat(0x3a4c56) }).box(-0.95, 1.52, -0.25, 0.95, 1.62, 0.25, mat(0x2b3a42));
    n.box(-0.93, 0.72, -0.23, 0.93, 1.52, 0.23, mat(0x2f8fb5, { em: 0.65 }), { top: mat(0x7fd6ee, { em: 0.8 }) });
    n.box(-0.93, 0.72, 0.2, 0.93, 0.8, 0.235, mat(0xe0c795, { em: 0.4 }));
    for (let i = 0; i < 14; i++) {
      const x = -0.8 + s.r() * 1.6;
      const y = 0.9 + s.r() * 0.52;
      const c = mat(s.pick([0xf7a13c, 0xf4e36b, 0xf26d6d, 0xffffff, 0x8fe0c0]), { em: 0.6 });
      const d = s.r() < 0.5 ? 1 : -1;
      n.tri([x - 0.06 * d, y, 0.238], [x + 0.06 * d, y - (d > 0 ? 0.035 : -0.035), 0.238], [x + 0.06 * d, y + (d > 0 ? 0.035 : -0.035), 0.238], c);
    }
    for (let i = 0; i < 7; i++) n.beam([-0.8 + i * 0.27, 0.78, 0.236], [-0.76 + i * 0.27 + s.r() * 0.08, 0.98 + s.r() * 0.25, 0.236], 0.03, mat(s.pick([0x3f9a5c, 0x66c07a, 0xd9596a]), { em: 0.45 }));
  },
  painting: (s) => {
    const { b, n } = s;
    b.box(-1.12, 0, 0, 1.12, 1.5, 0.05, mat(BRASS)).box(-1.05, 0.07, 0.05, 1.05, 1.43, 0.056, mat(0x1f4f86));
    const L: [number, number, number, number][] = [[-1.05, 0.07, 0.62, 0x173a66], [0.0, 0.07, 0.42, 0x2b6cae], [-0.5, 0.55, 0.4, 0x3b86c9]];
    for (const [x, y, h, c] of L) n.quad([x, y, 0.058], [x + 1.05, y, 0.058], [x + 1.05, y + h, 0.058], [x + 0.15, y + h * 0.8, 0.058], mat(c));
    n.quad([0.48, 0.98, 0.06], [0.78, 0.98, 0.06], [0.72, 1.24, 0.06], [0.52, 1.22, 0.06], mat(0xf2e3bd)).quad([-0.03, 0.2, 0.06], [0.05, 0.2, 0.06], [0.04, 0.52, 0.06], [-0.01, 0.52, 0.06], mat(0xf4efe2));
  },
  dino: (s) => {
    const { b } = s;
    b.box(-1.2, 0, -0.4, 1.2, 0.18, 0.4, mat(0x33383d), { top: mat(0x454b51) });
    const w = mat(0xeadfc6);
    const sp: [number, number][] = [[-1.15, 1.0], [-0.85, 0.92], [-0.55, 0.92], [-0.2, 1.02], [0.15, 1.12], [0.42, 1.3], [0.6, 1.55]];
    for (let i = 1; i < sp.length; i++) b.beam([sp[i - 1][0], sp[i - 1][1], 0], [sp[i][0], sp[i][1], 0], 0.035 + i * 0.006, w);
    for (let i = 0; i < 6; i++) for (const z of [-1, 1]) {
      const x = -0.22 + i * 0.1;
      const y = 1.02 + i * 0.03;
      b.beam([x, y, 0], [x + 0.04, y - 0.16, z * 0.15], 0.018, w).beam([x + 0.04, y - 0.16, z * 0.15], [x + 0.05, y - 0.33, z * 0.05], 0.016, w);
    }
    for (const z of [-0.13, 0.13]) b.beam([-0.3, 0.98, z], [-0.08, 0.66, z], 0.05, w).beam([-0.08, 0.66, z], [-0.3, 0.4, z], 0.04, w).beam([-0.3, 0.4, z], [-0.18, 0.19, z], 0.035, w).beam([-0.18, 0.2, z], [0.05, 0.19, z], 0.035, w).beam([0.34, 1.1, z], [0.46, 0.94, z], 0.022, w).beam([0.46, 0.94, z], [0.56, 1.0, z], 0.018, w);
    b.box(0.55, 1.5, -0.09, 0.98, 1.66, 0.09, w).box(0.62, 1.4, -0.07, 0.95, 1.45, 0.07, w).box(0.68, 1.57, 0.091, 0.76, 1.63, 0.095, mat(0x26282b));
    for (let i = 0; i < 6; i++) b.box(0.66 + i * 0.05, 1.45, 0.05, 0.68 + i * 0.05, 1.5, 0.08, mat(0xffffff));
    b.beam([-0.05, 0.18, 0], [-0.05, 1.0, 0], 0.02, mat(0x8b9196));
  },
  yacht: (s) => {
    const { b } = s;
    plinth(s, 0.34, 0.84);
    b.box(-0.05, 0.84, -0.05, 0.05, 0.92, 0.05, mat(BRASS));
    b.extrude([[-0.8, -0.16], [0.4, -0.18], [0.92, 0], [0.4, 0.18], [-0.8, 0.16]], 0.92, 1.08, mat(0x1f3550), { top: mat(0xd9b27c) });
    b.box(-0.6, 1.08, -0.13, 0.36, 1.18, 0.13, mat(0xffffff)).box(-0.5, 1.18, -0.11, 0.18, 1.27, 0.11, mat(0xffffff)).box(-0.36, 1.27, -0.09, 0.0, 1.34, 0.09, mat(0xffffff));
    b.box(-0.5, 1.11, 0.131, 0.3, 1.15, 0.134, mat(0x26323c)).box(-0.42, 1.21, 0.111, 0.14, 1.24, 0.114, mat(0x26323c)).beam([-0.18, 1.34, 0], [-0.22, 1.56, 0], 0.015, mat(0xd9dddf));
  },
  capsule: (s) => {
    const { b } = s;
    b.lathe(0, 0, [[1.05, 0], [1.1, 0.1], [1.05, 0.2], [0, 0.2]], 28, mat(0x33383d));
    b.lathe(0, 0, [[0.55, 0.22], [1.0, 0.42], [1.02, 0.5]], 28, mat(0x4a3428)).lathe(0, 0, [[1.02, 0.5], [0.44, 1.62], [0.4, 1.7], [0.4, 1.86], [0, 1.9]], 28, mat(0xb9b4aa));
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      b.beam([Math.cos(a) * 1.02, 0.52, Math.sin(a) * 1.02], [Math.cos(a) * 0.46, 1.6, Math.sin(a) * 0.46], 0.022, mat(0x7c766c));
    }
    b.push().translate(0, 1.0, 0.72).rotX(-0.48);
    b.box(-0.24, -0.26, -0.02, 0.24, 0.3, 0.05, mat(0xa8a196)).box(-0.13, 0.02, 0.05, 0.13, 0.2, 0.07, mat(0x26323c));
    b.pop();
  },
};
/** Put a piece in a free place of radius r. What is too large comes as a model on a plinth. */
export function treasure(s: Room, id: string, x: number, z: number, rot: number, r: number, y = 0) {
  const need = REACH[id] ?? 0.6;
  const k = Math.min(1, r / need);
  if (id === 'plant') return void s.plant(x, z, 1.75 * Math.max(0.7, k), 'palm', BRASS);
  const up = k < 0.6 ? 0.8 : 0;
  if (up) {
    s.b.push().translate(x, 0, z).rotY(rot);
    plinth(s, Math.min(r, 0.34), up);
    s.b.pop();
  }
  if (id === 'jet') {
    s.b.push().translate(x, 0, z).rotY(rot);
    plinth(s, 0.32, 0.86);
    s.b.pop();
    s.b.beam([x, 0.86, z], [x, 1.12, z], 0.03, mat(BRASS));
    s.prop('plane-prop', x, z, rot + HALF, [0xf4f1ea, 0xc79a45], { y: 1.02, scale: 0.075 });
    return;
  }
  if (id === 'statue') {
    s.both(x, 0, z, rot, (b) => b.box(-0.5, 0, -0.4, 0.5, 0.36, 0.4, mat(0xe9e4da)).box(-0.3, 0.14, 0.4, 0.3, 0.24, 0.405, mat(BRASS)));
    const m = 0x8a5a2e;
    const f = s.figure(x, z, rot + 0.9, { cols: [m, shade(m, 0.8), m, shade(m, 0.92), shade(m, 0.75)], hair: 0, outfit: 6, scale: 1.12, item: 0, y: 0.36 });
    f.fixed = true;
    f.ph = 1.45;
    return;
  }
  if (id === 'piano') return void piano(s, x, z, rot, k);
  const d = DRAW[id];
  if (!d) return;
  for (const q of [s.b, s.n, s.g]) q.push().translate(x, y + up, z).rotY(rot).scale(k);
  d(s);
  for (const q of [s.b, s.n, s.g]) q.pop();
}
