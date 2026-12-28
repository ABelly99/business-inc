/** Eight places to live. What the owner collects stands in them. */
import { mat, PAT, shade } from '../gfx/mesh';
import { HALF, type Hole, Room, type Side, type Stop } from './kit';
import { HANGS, treasure } from './things';

export interface HomeLook {
  id: string;
  items: string[];
  skin: number;
  hair: number;
}
/** a free place: position, direction, radius */
type Spot = [x: number, z: number, rot: number, r: number];
const BRASS = 0xc79a45;

function bed(s: Room, x: number, z: number, rot: number, w: number, c: number, wood: number) {
  s.both(x, 0, z, rot, (b) => {
    b.box(-w / 2, 0.1, -1.0, w / 2, 0.3, 1.0, mat(wood)).box(-w / 2 - 0.04, 0, -1.08, w / 2 + 0.04, 0.95, -1.0, mat(shade(wood, 0.92)));
    b.box(-w / 2 + 0.03, 0.3, -0.98, w / 2 - 0.03, 0.5, 0.97, mat(0xf6f1e6));
    b.box(-w / 2 - 0.02, 0.32, -0.38, w / 2 + 0.02, 0.56, 1.02, mat(c)).box(-w / 2 - 0.02, 0.5, -0.52, w / 2 + 0.02, 0.575, -0.3, mat(shade(c, 1.25)));
    const n = w > 1.2 ? 2 : 1;
    for (let i = 0; i < n; i++) b.blob(((i + 0.5) / n - 0.5) * w * 0.94, 0.57, -0.75, (w / n) * 0.4, 0.1, 0.18, 10, 6, mat(0xffffff));
  });
}
function fire(s: Room, side: Side, u: number, w: number, c: number, lit: boolean, H = 1.15) {
  s.on(side, u, 0, () => {
    const { b, n } = s;
    b.box(-w / 2, 0, 0, w / 2, H, 0.34, mat(c)).box(-w / 2 - 0.1, H, 0, w / 2 + 0.1, H + 0.07, 0.42, mat(shade(c, 1.08)));
    b.box(-w * 0.32, 0.02, 0.34, w * 0.32, H * 0.72, 0.346, mat(0x2b2320));
    b.box(-w * 0.42, 0, 0.34, -w * 0.32, H * 0.82, 0.38, mat(shade(c, 0.94))).box(w * 0.32, 0, 0.34, w * 0.42, H * 0.82, 0.38, mat(shade(c, 0.94))).box(-w * 0.42, H * 0.72, 0.34, w * 0.42, H * 0.84, 0.38, mat(shade(c, 0.94)));
    if (!lit) return;
    n.push();
    if (side === 'R') n.translate(u, 0, 0);
    else n.translate(0, 0, u).rotY(HALF);
    for (let i = 0; i < 6; i++) n.tri([-w * 0.24 + i * w * 0.08, 0.1, 0.352], [-w * 0.13 + i * w * 0.08, 0.1, 0.352], [-w * 0.18 + i * w * 0.08, 0.32 + s.r() * 0.26, 0.352], mat(s.pick([0xffb347, 0xff8a3c, 0xffd98a]), { em: 1 }));
    n.pop();
    b.beam([-w * 0.26, 0.1, 0.37], [w * 0.26, 0.14, 0.37], 0.09, mat(0x5b3826));
  });
}
function kitchen(s: Room, u0: number, u1: number, c: number, top: number, metal = 0x9aa2a7) {
  const { b } = s;
  s.counter(u0, 0.02, u1, 0.62, 0.92, mat(c, { pat: PAT.TILES, c2: shade(c, 0.94), cw: 0.55, ch: 0.84, fx: 0.4 }), top);
  s.on('R', (u0 + u1) / 2, 1.5, () => b.box(-(u1 - u0) / 2 + 0.7, 0, 0, (u1 - u0) / 2, 0.62, 0.32, mat(c, { pat: PAT.TILES, c2: shade(c, 0.94), cw: 0.55, ch: 0.6, fx: 0.4 })));
  b.box(u1 + 0.02, 0, 0.02, u1 + 0.72, 1.95, 0.66, mat(metal)).box(u1 + 0.08, 0.85, 0.66, u1 + 0.12, 1.5, 0.69, mat(shade(metal, 0.7)));
  b.box(u0 + 0.1, 0.92, 0.1, u0 + 0.62, 0.94, 0.52, mat(0x26282b));
  for (const [x, z] of [[0.22, 0.22], [0.48, 0.4]]) b.cyl(u0 + x, z, 0.09, 0.94, 0.95, 12, mat(0x55595e));
  b.cyl(u0 + 0.22, 0.22, 0.1, 0.95, 1.08, 12, mat(0xb8452f), mat(0x2b1f1a));
}
function lounger(s: Room, x: number, z: number, rot: number, c: number) {
  s.both(x, 0, z, rot, (b) => {
    b.box(-0.33, 0.22, -0.5, 0.33, 0.3, 0.95, mat(c)).push().translate(0, 0.28, -0.5).rotX(0.75);
    b.box(-0.33, 0, -0.03, 0.33, 0.75, 0.05, mat(c)).pop();
    for (const [i, j] of [[-0.3, -0.4], [0.3, -0.4], [-0.3, 0.85], [0.3, 0.85]]) b.box(i - 0.02, 0, j - 0.02, i + 0.02, 0.22, j + 0.02, mat(0x4a3526));
  });
}
interface Plan {
  size: [number, number, number];
  night: number;
  build: (s: Room) => Spot[];
  /** where the owner sits */
  seat: [x: number, z: number, yaw: number, y?: number];
  /** wall for a picture */
  wall: [Side, number, number, number];
}
const tall = (n: number, D: number, w: number, h: number, frame: number, y = 0.5): Hole[] => Array.from({ length: n }, (_, i) => ({ u: (D / n) * (i + 0.5) - w / 2, y, w, h, frame, cols: 2, rows: 3, view: 'city' as const }));
const PLANS: Record<string, Plan> = {
  home0: {
    size: [5.6, 4.7, 2.75], night: 0.5, seat: [2.75, 3.3, Math.PI], wall: ['R', 2.0, 1.35, 0.55],
    build: (s) => {
      s.floor(mat(0xa9825a, { pat: PAT.PLANKS, c2: 0x9a744e, cw: 1.1, ch: 0.17 }));
      s.wall('L', { m: mat(0xe6d3a3), trim: 0xc9b07c, holes: [{ u: 1.7, y: 0.85, w: 1.25, h: 1.4, frame: 0xf2ece0, cols: 2, rows: 2, view: 'dark' }] });
      s.wall('R', { m: mat(0xe6d3a3), trim: 0xc9b07c, holes: [{ u: 4.45, y: 0, w: 0.85, h: 2.05, kind: 'door', frame: 0x8a6242, view: 'hall' }] });
      const { b, n } = s;
      // the famous view
      n.quad([-0.13, 0.85, 2.95], [-0.13, 0.85, 1.7], [-0.13, 2.25, 1.7], [-0.13, 2.25, 2.95], mat(0xb0583e, { pat: PAT.BRICK, c2: 0x98482f, cw: 0.22, ch: 0.09, em: 0.42 }));
      bed(s, 1.1, 1.12, 0, 0.95, 0x4f7f8f, 0x9a6239);
      s.counter(2.2, 0.02, 3.7, 0.58, 0.9, mat(0xeee6d4), 0xb98a55);
      b.box(2.3, 0.9, 0.12, 2.8, 0.96, 0.48, mat(0xf4f4f0)).cyl(2.44, 0.3, 0.08, 0.96, 0.97, 12, mat(0x33383d)).cyl(2.66, 0.3, 0.08, 0.96, 0.97, 12, mat(0x33383d)).cyl(2.66, 0.3, 0.09, 0.97, 1.1, 12, mat(0xb8452f), mat(0x2b1f1a));
      s.shelf('R', 3.0, 1.55, 1.3, 0x9a6239, [0xc23b3b, 0x3f6f62, 0xe7dcc3, 0xd9a441], 0.2, 'jars');
      s.table(2.75, 2.55, 0.4, 0xb98a55, 0x6b4a30, 'square').chair(2.75, 3.3, Math.PI, 'wood', 0x9a6239);
      s.laptop(2.75, 0.74, 2.6, 0).mug(3.0, 0.74, 2.4, 0xc23b3b);
      // clothes rail
      b.beam([4.0, 0, 0.2], [4.0, 1.6, 0.2], 0.03, mat(0x3a3f45)).beam([4.0, 1.6, 0.2], [4.0, 1.6, 1.1], 0.03, mat(0x3a3f45)).beam([4.0, 0, 1.1], [4.0, 1.6, 1.1], 0.03, mat(0x3a3f45));
      for (let i = 0; i < 5; i++) b.box(3.86, 0.85 + s.r() * 0.15, 0.3 + i * 0.15, 4.14, 1.56, 0.4 + i * 0.15, mat(s.pick([0x33475b, 0xe7dcc3, 0xb0563c, 0x4f7f8f, 0x26282b])));
      for (let i = 0; i < 9; i++) b.box(0.03, 0.06, 1.75 + i * 0.13, 0.13, 0.62, 1.84 + i * 0.13, mat(0xf0ebe0));
      s.box3(4.9, 3.0, 0.6, 0.5, 0.5, 0xc49a68, 0.1).box3(4.86, 3.02, 0.45, 0.35, 0.4, 0xd0a976, 0.3, 0.5).pendant(2.9, 2.6, 2.05, 0x3a332c, 'bulb').rug(2.75, 2.95, 1.9, 1.7, 0xb0563c, 0xe0c090);
      return [[0.62, 3.95, HALF, 0.6], [1.95, 4.1, Math.PI * 0.9, 0.62], [4.75, 4.0, -HALF, 0.62]];
    },
  },
  home1: {
    size: [7.0, 5.6, 3.35], night: 0.3, seat: [1.0, 3.2, HALF], wall: ['R', 1.35, 1.45, 0.72],
    build: (s) => {
      s.floor(mat(0xb98654, { pat: PAT.HERRINGBONE, c2: 0xa87646, cw: 0.55, ch: 0.55 }));
      s.wall('L', { m: mat(0xf0e3cb), trim: 0xffffff, holes: tall(2, 5.6, 1.05, 2.1, 0xffffff, 0.6) });
      s.wall('R', { m: mat(0xf0e3cb), trim: 0xffffff, holes: [{ u: 5.75, y: 0, w: 0.9, h: 2.2, kind: 'door', frame: 0xffffff, view: 'hall' }] });
      fire(s, 'R', 3.6, 1.5, 0xf4efe6, false);
      s.picture('R', 3.6, 1.45, 1.0, 1.1, BRASS, 0xc9803f, 0x2f5f73, 1).mug(3.1, 1.22, 0.2, 0x3f6f62);
      s.rug(2.3, 3.2, 2.7, 2.6, 0x8f3f35, 0xe0c090, PAT.WALLPAPER).sofa(0.95, 3.2, HALF, 1.95, 0xc9803f).table(2.2, 3.2, 0.42, 0x9a6239, 0x5b3826, 'round', 0.42).mug(2.1, 0.42, 3.1).chair(3.3, 3.9, -2.2, 'velvet', 0x3f6f62);
      s.bookcase('R', 5.0, 0.95, 2.1, 0x9a6239, [0xc23b3b, 0x2f5f8f, 0xe7dcc3, 0xd9a441]);
      s.floorLamp(0.5, 1.7, BRASS).plant(0.5, 0.55, 1.2, 'fig').pendant(3.4, 3.0, 2.5, 0xf2ece0, 'globe');
      return [[5.9, 2.5, -HALF, 0.8], [5.6, 4.6, -2.4, 0.95], [3.5, 4.9, Math.PI, 0.65], [1.0, 5.0, 2.4, 0.6]];
    },
  },
  home2: {
    size: [8.8, 6.8, 4.3], night: 0.25, seat: [1.15, 4.1, HALF], wall: ['R', 4.3, 1.6, 1],
    build: (s) => {
      s.floor(mat(0x9c8468, { pat: PAT.PLANKS, c2: 0x8c7459, cw: 1.8, ch: 0.24 }));
      const brick = mat(0xb06a4c, { pat: PAT.BRICK, c2: 0x9c593d, cw: 0.42, ch: 0.14 });
      s.wall('L', { m: brick, trim: 0x33383d, holes: Array.from({ length: 2 }, (_, i) => ({ u: 0.55 + i * 3.1, y: 0.7, w: 2.65, h: 3.1, frame: 0x2b2e32, cols: 5, rows: 5, view: 'city' as const })) });
      s.wall('R', { m: brick, trim: 0x33383d, holes: [{ u: 6.6, y: 0, w: 1.7, h: 2.5, kind: 'door', frame: 0x2b2e32, view: 'dark' }] });
      const { b } = s;
      // freight lift with folding gate
      for (let i = 0; i < 8; i++) b.beam([6.7 + i * 0.21, 0.05, -0.06], [6.9 + i * 0.21, 2.4, -0.06], 0.02, mat(0x8b9196)).beam([6.9 + i * 0.21, 0.05, -0.06], [6.7 + i * 0.21, 2.4, -0.06], 0.02, mat(0x8b9196));
      b.box(6.5, 2.55, 0, 8.4, 2.75, 0.03, mat(0xf3c53c, { pat: PAT.HAZARD, c2: 0x2b2e33, cw: 0.24, ch: 0.24 }));
      kitchen(s, 0.9, 3.0, 0x33383d, 0xc9a274);
      s.rug(2.5, 4.1, 3.3, 2.9, 0xe7dcc8, 0x46606a).sofa(1.05, 4.1, HALF, 2.4, 0x8a4b32, 0x2b2e32).longTable(2.1, 3.6, 2.9, 4.6, 0xb98a55, 0x2b2e32, 0.4).chair(3.9, 4.9, -2.3, 'rattan', 0xc69a62, 0x2b2e32).mug(2.4, 0.4, 4.0);
      s.stool(1.6, 1.35, 0.7, 0xb98a55, 0x2b2e32).stool(2.3, 1.35, 0.7, 0xb98a55, 0x2b2e32);
      for (const x of [1.7, 2.6]) s.pendant(x, 1.3, 2.4, 0x2b2e32, 'dome');
      b.push().translate(4.4, 3.7, 0.5).rotZ(-HALF);
      b.cyl(0, 0, 0.17, -4.2, 4.2, 12, mat(0xb8bfc3, { pat: PAT.CORRUGATED, cw: 0.5, ch: 0.5 }));
      b.pop();
      s.plant(0.6, 6.2, 1.5, 'fig', 0x33383d).floorLamp(0.6, 2.5, 0x2b2e32);
      return [[5.3, 1.1, 0, 0.95], [7.4, 3.6, -HALF, 1.0], [4.9, 5.8, Math.PI, 1.3], [7.8, 5.9, -2.4, 0.85], [2.6, 6.2, Math.PI, 0.6]];
    },
  },
  home4: {
    size: [8.6, 6.8, 3.7], night: 0.6, seat: [2.4, 2.15, 0.3], wall: ['R', 5.75, 1.6, 0.95],
    build: (s) => {
      s.floor(mat(0x7a4f33, { pat: PAT.HERRINGBONE, c2: 0x6c4429, cw: 0.6, ch: 0.6 }));
      const wall = mat(0x2f4f4a);
      const base = mat(0xf0e8d8, { pat: PAT.TILES, c2: 0xe2d8c5, cw: 0.75, ch: 1.05, fx: 0.3 });
      s.wall('L', { m: wall, base, baseH: 1.05, trim: 0xf0e8d8, holes: tall(3, 6.8, 1.1, 2.4, 0xf4efe6, 0.75) });
      s.wall('R', { m: wall, base, baseH: 1.05, trim: 0xf0e8d8, holes: [{ u: 7.2, y: 0, w: 1.0, h: 2.3, kind: 'door', frame: 0xf4efe6, view: 'light' }] });
      fire(s, 'R', 3.2, 1.7, 0xf4efe6, true);
      s.picture('R', 3.2, 1.55, 1.2, 1.35, BRASS, 0x74303a, 0xe9c98a, 0);
      s.bookcase('R', 1.2, 1.7, 2.6, 0x5b3826, [0x74303a, 0x2f4a3f, 0xc79a45, 0x33475b, 0xe7dcc3]);
      s.rug(3.2, 3.6, 3.9, 3.2, 0x8f3f35, 0xd9b26a, PAT.WALLPAPER).sofa(3.2, 5.0, Math.PI, 2.2, 0x6b3a2a, 0x3c2620).chair(2.4, 2.1, 0.3, 'velvet', 0xc9803f).chair(4.2, 2.1, -0.3, 'velvet', 0xc9803f).table(3.2, 3.5, 0.45, 0x5b3826, BRASS, 'round', 0.42).mug(3.1, 0.42, 3.4);
      s.chandelier(3.3, 3.6, 2.6, 0.55).floorLamp(1.0, 3.0, BRASS).plant(0.6, 6.2, 1.4, 'palm', BRASS).plant(0.55, 0.6, 1.1, 'fern', 0xf0e8d8);
      return [[6.3, 1.5, 0, 0.75], [7.5, 4.0, -HALF, 1.05], [6.4, 5.7, -2.6, 1.0], [0.75, 4.6, HALF, 0.65], [4.9, 6.1, Math.PI, 0.6], [1.9, 6.0, 2.8, 0.6]];
    },
  },
  home3: {
    size: [9.4, 7.2, 3.6], night: 0.1, seat: [7.9, 4.7, -HALF], wall: ['R', 5.5, 1.35, 1],
    build: (s) => {
      s.floor(mat(0xe2d3bb, { pat: PAT.PLANKS, c2: 0xd3c2a6, cw: 1.6, ch: 0.22 }));
      s.wall('L', { m: mat(0xdfe5d6), trim: 0xffffff, holes: [{ u: 0.7, y: 0.75, w: 1.5, h: 2.2, frame: 0xffffff, cols: 2, rows: 3 }, { u: 3.1, y: 0, w: 2.8, h: 2.7, frame: 0xffffff, cols: 4, rows: 3, view: 'sky' }] });
      s.wall('R', { m: mat(0xdfe5d6), trim: 0xffffff, holes: [{ u: 7.6, y: 0, w: 1.05, h: 2.3, kind: 'door', frame: 0xffffff, view: 'city' }] });
      const { b, n } = s;
      // the garden behind the glass and the red door
      for (let i = 0; i < 16; i++) n.blob(-0.12, 0.25 + s.r() * 1.1, 3.25 + s.r() * 2.5, 0.02, 0.26, 0.3, 9, 6, mat(s.pick([0x5f9a4f, 0x7fae5b, 0x4b8a55]), { em: 0.55 }));
      for (let i = 0; i < 9; i++) n.blob(-0.1, 0.4 + s.r() * 0.7, 3.3 + s.r() * 2.4, 0.01, 0.05, 0.05, 6, 4, mat(s.pick([0xe59aa8, 0xffffff, 0xf7d560]), { em: 0.7 }));
      b.push().translate(7.62, 0, 0.0).rotY(-1.1);
      b.box(0, 0.02, -0.02, 1.0, 2.25, 0.03, mat(0xb8332f)).box(0.14, 1.2, 0.03, 0.86, 2.05, 0.042, mat(0xc7443f)).box(0.14, 0.2, 0.03, 0.86, 1.0, 0.042, mat(0xc7443f)).blob(0.88, 1.1, 0.06, 0.04, 0.04, 0.04, 8, 5, mat(BRASS));
      b.pop();
      kitchen(s, 0.6, 3.6, 0x5f7f78, 0xf4efe6);
      s.counter(1.2, 1.95, 3.6, 2.75, 0.94, mat(0x3f5a55), 0xf4efe6);
      for (const x of [1.6, 2.4, 3.2]) s.stool(x, 3.1, 0.7, 0xb98a55, BRASS).pendant(x, 2.35, 2.25, BRASS, 'globe');
      b.lathe(2.9, 2.3, [[0.08, 0.94], [0.17, 1.02], [0.18, 1.05]], 12, mat(0xffffff));
      for (let i = 0; i < 5; i++) b.blob(2.9 + Math.cos(i * 1.3) * 0.08, 1.08, 2.3 + Math.sin(i * 1.3) * 0.08, 0.055, 0.055, 0.055, 7, 5, mat(s.pick([0xe7702c, 0xf2c033, 0x8fae4a])));
      s.longTable(1.6, 4.4, 3.8, 5.4, 0xc9a274, 0xffffff);
      for (const x of [2.1, 3.2]) s.chair(x, 4.1, 0, 'rattan', 0xc69a62).chair(x, 5.7, Math.PI, 'rattan', 0xc69a62);
      b.cyl(2.7, 4.9, 0.07, 0.75, 1.0, 10, mat(0x8fb8d6), null, 0.09);
      for (let i = 0; i < 7; i++) b.blob(2.7 + Math.cos(i) * 0.12, 1.12 + (i % 3) * 0.07, 4.9 + Math.sin(i) * 0.12, 0.07, 0.07, 0.07, 7, 5, mat(s.pick([0xf4dfe0, 0xe59aa8, 0xffffff, 0xf7d560])));
      s.rug(7.0, 4.7, 2.7, 2.8, 0xf3e3cd, 0xb8332f).sofa(8.0, 4.7, -HALF, 2.2, 0x46606a, BRASS).table(6.7, 4.7, 0.42, 0xf4efe6, BRASS, 'marble', 0.42).mug(6.6, 0.42, 4.6);
      return [[5.2, 0.8, 0, 0.75], [6.5, 1.0, 0, 0.7], [8.7, 2.6, -HALF, 0.65], [5.1, 3.0, 0.4, 1.0], [5.2, 6.3, Math.PI, 1.1], [8.4, 6.6, -2.5, 0.65], [0.6, 6.5, 2.4, 0.65]];
    },
  },
  home5: {
    size: [10.4, 7.8, 3.5], night: 0.12, seat: [1.25, 4.6, HALF], wall: ['R', 4.6, 1.3, 1.15],
    build: (s) => {
      s.floor(mat(0xcdb48f, { pat: PAT.HERRINGBONE, c2: 0xbfa47c, cw: 0.7, ch: 0.7 }));
      s.wall('L', { m: mat(0xf3ede1), trim: 0xd8cbb4, holes: [{ u: 0.45, y: 0.3, w: 6.9, h: 2.9, frame: 0xf6f1e6, cols: 6, rows: 1, view: 'city' }] });
      s.wall('R', { m: mat(0xf3ede1), trim: 0xd8cbb4, holes: [{ u: 8.7, y: 0, w: 1.1, h: 2.4, kind: 'open', frame: 0xf6f1e6, view: 'hall' }] });
      const { n } = s;
      for (let i = 0; i < 46; i++) n.blob(-0.1, 0.36 + s.r() * 0.62, 0.55 + s.r() * 6.7, 0.02, 0.2 + s.r() * 0.14, 0.26 + s.r() * 0.16, 9, 6, mat(s.pick([0x6f9e4f, 0x86ad55, 0x5a8c49, 0xa8b659, 0xc9a94f]), { em: 0.6 }));
      s.rug(2.9, 4.5, 4.0, 3.8, 0xeadfcb, 0xc9b38c).sofa(1.05, 4.5, HALF, 2.8, 0xd8cfc0, BRASS).sofa(3.0, 6.0, Math.PI, 1.9, 0xb0846a, BRASS).table(2.75, 4.4, 0.55, 0xf4efe6, BRASS, 'marble', 0.4).mug(2.6, 0.4, 4.3).chair(4.4, 3.6, -1.9, 'velvet', 0x5f7f78);
      s.desk(2.0, 1.4, 0, 1.9, 0.8, 0x7a4d33, BRASS, { lamp: BRASS, lap: true }).chair(2.0, 0.75, 0, 'office', 0x5f7f78, BRASS);
      s.bookcase('R', 1.4, 2.2, 2.7, 0xf6f1e6, [0xb0846a, 0x5f7f78, 0xc79a45, 0x33475b, 0xe7dcc3]);
      s.floorLamp(0.6, 2.7, BRASS).plant(0.65, 7.2, 1.6, 'palm', BRASS).chandelier(3.2, 4.4, 2.5, 0.5);
      return [[3.4, 0.75, 0, 0.65], [6.4, 1.15, 0, 1.0], [9.4, 2.9, -HALF, 0.95], [6.6, 3.8, 0.5, 1.2], [9.2, 5.3, -HALF, 1.25], [6.9, 6.6, Math.PI, 1.25], [4.9, 7.1, Math.PI, 0.62], [9.5, 7.2, -2.4, 0.6]];
    },
  },
  home6: {
    size: [11.4, 8.8, 3.4], night: 0.82, seat: [1.2, 7.35, 0.5], wall: ['R', 3.0, 1.25, 1.2],
    build: (s) => {
      s.floor(mat(0xd6cec0, { pat: PAT.TILES, c2: 0xcbc2b2, cw: 1.2, ch: 1.2, fx: 1 }));
      s.wall('L', { m: mat(0x4a3a30), trim: 0x2e2520, holes: [{ u: 0.3, y: 0.05, w: 5.0, h: 3.2, frame: 0x2b2e32, cols: 4, rows: 1, view: 'city' }, { u: 5.6, y: 0.05, w: 2.9, h: 3.2, frame: 0x2b2e32, cols: 2, rows: 1, view: 'city' }] });
      s.wall('R', { m: mat(0x5b4636, { pat: PAT.TILES, c2: 0x634d3c, cw: 1.0, ch: 3.5, fx: 0.4 }), trim: 0x2e2520, holes: [{ u: 9.6, y: 0, w: 1.2, h: 2.5, kind: 'open', frame: 0x2b2e32, view: 'light' }] });
      const { b, n, g } = s;
      fire(s, 'R', 6.4, 3.0, 0x3a332e, true, 0.8);
      // terrace
      n.quad([0, 0.012, 8.8], [6.4, 0.012, 8.8], [6.4, 0.012, 6.2], [0, 0.012, 6.2], mat(0x8c6a4c, { pat: PAT.PLANKS, c2: 0x7c5c40, cw: 2.2, ch: 0.16 }));
      for (let i = 0; i < 5; i++) { b.box(i * 1.6, 0, 6.16, i * 1.6 + 0.05, 1.05, 6.21, mat(0x2b2e32)); if (i < 4) g.box(i * 1.6 + 0.05, 0.08, 6.17, i * 1.6 + 1.6, 1.0, 6.19, mat(0xd6eef2, { em: 0.35 })); }
      lounger(s, 1.2, 7.4, 0.5, 0xf4efe6);
      lounger(s, 2.6, 7.5, 0.5, 0xf4efe6);
      b.lathe(4.9, 7.5, [[0.75, 0], [0.8, 0.55], [0.78, 0.62], [0.68, 0.62], [0.66, 0.5]], 26, mat(0x4a3a30));
      n.disc(4.9, 0.53, 7.5, 0.67, 26, mat(0x59c3d6, { em: 0.7 }));
      for (let i = 0; i < 4; i++) n.blob(0.5 + i * 1.7, 0.1, 8.55, 0.05, 0.05, 0.05, 6, 4, mat(0xffd98a, { em: 1 }));
      s.rug(3.4, 3.2, 4.0, 3.2, 0x2f3b4a, BRASS).sofa(1.3, 3.2, HALF, 2.7, 0xe7dcc8, BRASS).sofa(3.3, 1.55, 0, 2.0, 0xe7dcc8, BRASS).table(3.2, 3.2, 0.6, 0x2b2320, BRASS, 'round', 0.38).mug(3.1, 0.38, 3.0).chair(5.0, 3.7, -1.9, 'velvet', 0xc9803f);
      for (const x of [2.3, 3.2, 4.1]) s.pendant(x, 3.2, 2.1, BRASS, 'globe');
      s.plant(0.6, 5.6, 1.5, 'palm', 0x2b2e32).plant(6.05, 6.7, 1.2, 'fig', 0x2b2e32).floorLamp(0.6, 0.7, BRASS);
      return [[8.6, 1.0, 0, 0.7], [6.6, 2.6, 0, 1.1], [10.4, 3.6, -HALF, 1.0], [8.1, 4.6, 0.6, 1.3], [10.2, 6.0, -HALF, 1.15], [7.9, 7.4, Math.PI, 1.6], [10.5, 8.0, -2.4, 0.75], [3.4, 5.3, Math.PI, 0.62], [5.2, 5.2, Math.PI, 0.9]];
    },
  },
  home7: {
    size: [13.0, 9.6, 4.4], night: 1, seat: [3.3, 2.2, 0], wall: ['R', 9.6, 1.35, 1.1],
    build: (s) => {
      s.floor(mat(0x3a3f47, { pat: PAT.TILES, c2: 0x434952, cw: 1.4, ch: 1.4, fx: 1 }));
      const f = 0xb98d45;
      s.wall('L', { m: mat(0x23272e), trim: f, holes: [{ u: 0.25, y: 0.05, w: 9.1, h: 4.15, frame: f, cols: 7, rows: 1, view: 'city' }] });
      s.wall('R', { m: mat(0x23272e), trim: f, holes: [{ u: 0.25, y: 0.05, w: 7.3, h: 4.15, frame: f, cols: 5, rows: 1, view: 'city' }] });
      const { b, n } = s;
      // lift in marble
      s.on('R', 12.05, 0, () => b.box(-4.2, 0, 0, 0.94, 4.35, 0.05, mat(0xe9e2d6, { pat: PAT.STONE, cw: 1.7, ch: 2.2 })).box(-0.6, 0, 0.05, 0.6, 2.5, 0.1, mat(f)).box(-0.5, 0, 0.1, -0.02, 2.4, 0.12, mat(shade(f, 1.15))).box(0.02, 0, 0.1, 0.5, 2.4, 0.12, mat(shade(f, 1.15))));
      n.box(11.85, 2.6, 0.06, 12.25, 2.76, 0.1, mat(0xffc15a, { em: 1 }));
      // round seating under a ring of light
      n.cyl(3.6, 3.7, 2.35, 0, 0.02, 40, mat(0x8a6a3a)).cyl(3.6, 3.7, 2.22, 0.01, 0.03, 40, mat(0xe7dcc8));
      s.sofa(3.6, 2.1, 0, 2.6, 0xf1e9da, f).sofa(2.0, 3.8, HALF, 2.0, 0xf1e9da, f).sofa(5.2, 3.8, -HALF, 2.0, 0xf1e9da, f).table(3.6, 3.8, 0.7, 0x23272e, f, 'marble', 0.38).mug(3.4, 0.38, 3.7);
      s.chandelier(3.6, 3.8, 2.7, 1.2, f);
      n.lathe(3.6, 3.8, [[1.7, 3.5], [1.78, 3.5], [1.78, 3.56], [1.7, 3.56], [1.7, 3.5]], 40, mat(0xffe5ae, { em: 1 }));
      s.longTable(8.2, 7.4, 11.2, 8.4, 0x2b2320, f);
      for (const x of [8.7, 9.7, 10.7]) s.chair(x, 7.1, 0, 'velvet', 0xf1e9da).chair(x, 8.7, Math.PI, 'velvet', 0xf1e9da);
      for (const x of [9.0, 10.4]) s.tableLamp(x, 0.75, 7.9, f);
      s.plant(0.7, 0.7, 1.8, 'palm', f).plant(0.7, 8.9, 1.7, 'palm', f).plant(8.05, 0.55, 1.5, 'palm', f);
      return [[7.0, 1.2, 0, 0.75], [12.1, 2.6, -HALF, 0.75], [7.3, 3.4, 0.4, 1.2], [10.1, 3.2, -0.5, 1.3], [12.1, 4.9, -HALF, 1.1], [9.3, 5.3, 0.5, 1.2], [6.6, 6.0, 0.6, 1.3], [1.9, 7.4, 2.4, 1.25], [4.7, 8.1, Math.PI, 2.05], [12.2, 8.9, -2.4, 0.65]];
    },
  },
};
export function home(o: HomeLook): Room {
  const p = PLANS[o.id] ?? PLANS.home0;
  const s = new Room(11);
  s.size(...p.size);
  s.night = p.night;
  const spots = p.build(s).slice();
  // the largest pieces choose first, each takes the tightest place that fits
  const floor = o.items.filter((i) => !HANGS.has(i));
  const size = (i: string) => ({ roadster: 9, capsule: 8, dino: 7, piano: 6, yacht: 4, jet: 4, aquarium: 5 })[i] ?? 1;
  const need: Record<string, number> = { roadster: 2.05, capsule: 1.25, dino: 1.25, piano: 1.15, aquarium: 1, yacht: 0.95, jet: 0.95, bike: 0.92 };
  for (const i of floor.sort((a, b) => size(b) - size(a))) {
    if (!spots.length) break;
    const want = need[i] ?? 0.55;
    const fit = spots.filter((q) => q[3] >= want).sort((a, b) => a[3] - b[3])[0] ?? spots.slice().sort((a, b) => b[3] - a[3])[0];
    spots.splice(spots.indexOf(fit), 1);
    // everything turns its good side to the viewer
    const [x, z, rot, r] = fit;
    treasure(s, i, x, z, rot >= 0 && rot <= HALF ? rot : x > s.W * 0.55 ? 0 : HALF * 0.88, r);
  }
  if (o.items.includes('painting')) {
    const [side, u, y, k] = p.wall;
    s.on(side, u, y, () => {
      s.n.push();
      if (side === 'R') s.n.translate(u, y, 0);
      else s.n.translate(0, y, u).rotY(HALF);
      treasure(s, 'painting', 0, 0, 0, 1.15 * k);
      s.n.pop();
    });
  }
  const [x, z, yaw, y] = p.seat;
  const cols = [o.skin, o.hair, 0x3f6f62, 0x2f3b4c, 0x26221f];
  s.figure(x, z, yaw, { pose: 1, cols, outfit: 0, y: y ?? 0 });
  // somebody comes by with coffee in the larger homes
  if (p.size[0] > 9) {
    const [W, D] = p.size;
    const loop: Stop[] = [{ x: W - 1.0, z: 0.9, go: 0, stay: 3, yaw: Math.PI }, { x: W - 2.4, z: D * 0.52, go: 4 }, { x: 5.9, z: D * 0.55, go: 3.4, stay: 4, yaw: -HALF, item: 5 }, { x: W - 2.4, z: D * 0.52, go: 3.4 }, { x: W - 1.0, z: 0.9, go: 4, stay: 9 }];
    s.figure(0, 0, 0, { role: 'suit', loop });
  }
  return s;
}
