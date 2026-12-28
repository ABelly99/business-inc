/** Cafés: five interiors, five levels of finish, four machines. */
import { type Mat, mat, mixColor, PAT, shade } from '../gfx/mesh';
import { HALF, type Hole, Room, type Stop } from './kit';

export interface CafeLook {
  size: number;
  style: string;
  level: number;
  equip: number;
  menu: string[];
  late: boolean;
  staff: number;
  util: number;
  brand: number;
  ink: number;
  seed: number;
}
interface Style {
  floor: Mat;
  left: Mat;
  right: Mat;
  base: Mat | null;
  trim: number;
  frame: number;
  body: Mat;
  top: number;
  wood: number;
  leg: number;
  seat: number;
  chair: 'wood' | 'metal' | 'shell' | 'velvet' | 'rattan';
  table: 'round' | 'square' | 'marble';
  lamp: number;
  hang: 'cone' | 'globe' | 'bulb' | 'dome' | 'tube';
  goods: number[];
  board: [number, number];
}
const WARM = [0xc8773d, 0x8e5a33, 0xe7dcc3, 0x3f5d4b, 0xb8452f, 0xd9a441, 0x5b3a28];
const looks = (brand: number): Record<string, Style> => ({
  corner: {
    floor: mat(0xb98255, { pat: PAT.HERRINGBONE, c2: 0xa06b42, cw: 0.52, ch: 0.52 }),
    left: mat(0xf0e4c9), right: mat(0xf0e4c9), base: mat(0x35574a, { pat: PAT.TILES, c2: 0x35574a, cw: 0.55, ch: 1.02, fx: 0 }), trim: 0x2a473c, frame: 0x35574a,
    body: mat(0x6e452b, { pat: PAT.TILES, c2: 0x6e452b, cw: 0.5, ch: 0.8, fx: 0 }), top: 0xf3ece0, wood: 0x8a5a38, leg: 0x3c2a1f, seat: 0x9a6239, chair: 'wood', table: 'round', lamp: 0xc79a45, hang: 'cone', goods: WARM, board: [0x23302b, 0xf0e8d6],
  },
  loft: {
    floor: mat(0xa9a59d, { pat: PAT.PAVEMENT, cw: 1.8, ch: 1.8 }),
    left: mat(0xb0634a, { pat: PAT.BRICK, c2: 0xd9b9a3, cw: 0.3, ch: 0.11 }), right: mat(0xb0634a, { pat: PAT.BRICK, c2: 0xd9b9a3, cw: 0.3, ch: 0.11 }), base: null, trim: 0x2f3236, frame: 0x2b2e33,
    body: mat(0x3a3f45, { pat: PAT.CORRUGATED, cw: 0.12, ch: 1 }), top: 0xc08a55, wood: 0xb98654, leg: 0x2b2e33, seat: 0x2f343a, chair: 'metal', table: 'square', lamp: 0x2b2e33, hang: 'bulb', goods: [0x2f343a, 0xc08a55, 0xd8d2c6, 0x7f8a90, 0xb8452f], board: [0x1e2124, 0xf4f0e6],
  },
  green: {
    floor: mat(0xe6dfd0, { pat: PAT.TERRAZZO, c2: 0xc58d6b, cw: 1.2, ch: 1.2 }),
    left: mat(0xf3f1e6), right: mat(0xdfeadb), base: null, trim: 0xffffff, frame: 0xffffff,
    body: mat(0x8fc3a2, { pat: PAT.TILES, c2: 0x7db391, cw: 0.1, ch: 0.1, fx: 0.6 }), top: 0xe9d6b4, wood: 0xd0a670, leg: 0xb48a58, seat: 0xd8b27c, chair: 'rattan', table: 'round', lamp: 0xd8b27c, hang: 'dome', goods: [0x7db391, 0xe9d6b4, 0xd98b6a, 0xffffff, 0x4d8350], board: [0x3c6b51, 0xfaf6e9],
  },
  express: {
    floor: mat(0xd7dadb, { pat: PAT.TILES, c2: 0xc6cacc, cw: 0.6, ch: 0.6, fx: 0.5 }),
    left: mat(0xf7f8f7), right: mat(0xfafbfa, { pat: PAT.TILES, c2: 0xfafbfa, cw: 0.24, ch: 0.12, fx: 0 }), base: null, trim: 0xdfe3e4, frame: 0x32383d,
    body: mat(0xffffff), top: 0x2f353a, wood: 0xe8d9bf, leg: 0x9aa2a7, seat: brand, chair: 'shell', table: 'round', lamp: 0x32383d, hang: 'tube', goods: [0xffffff, brand, 0x32383d, 0xc9d0d3], board: [0x15191d, 0xffffff],
  },
  grand: {
    floor: mat(0xf1ebdf, { pat: PAT.TILES, c2: 0x3a3437, cw: 0.62, ch: 0.62, fx: 1 }),
    left: mat(0x74303a, { pat: PAT.WALLPAPER, c2: 0x8d4650, cw: 0.34, ch: 0.34, fx: 0.8 }), right: mat(0x74303a, { pat: PAT.WALLPAPER, c2: 0x8d4650, cw: 0.34, ch: 0.34, fx: 0.8 }), base: mat(0x4a2e22, { pat: PAT.TILES, c2: 0x4a2e22, cw: 0.62, ch: 1.02, fx: 0 }), trim: 0xc79a45, frame: 0xc79a45,
    body: mat(0x4a2e22, { pat: PAT.TILES, c2: 0x5a3a2b, cw: 0.62, ch: 0.85, fx: 0.3 }), top: 0xf4efe6, wood: 0x6b4530, leg: 0xc49a4a, seat: 0x9c3441, chair: 'velvet', table: 'marble', lamp: 0xc79a45, hang: 'globe', goods: [0xc79a45, 0x74303a, 0xf4efe6, 0x2f4a3f, 0x4a2e22], board: [0x2a1c18, 0xe8c982],
  },
});

/** The machine is what a guest looks at first, so it grows with the money spent. */
function machine(s: Room, x: number, y: number, z: number, lvl: number, brand: number, metal = 0xc9cfd3) {
  const w = [0.46, 0.78, 0.86, 1.1][lvl];
  const { b } = s;
  const body = mat(lvl === 3 ? 0xb9853b : lvl === 2 ? 0x2c3035 : metal);
  const side = mat(lvl === 0 ? metal : brand);
  b.box(x - w / 2, y, z - 0.24, x + w / 2, y + 0.09, z + 0.24, mat(0x2b2f33));
  b.box(x - w / 2, y + 0.3, z - 0.24, x + w / 2, y + 0.5, z + 0.24, body, { top: mat(0xdfe4e6) });
  b.box(x - w / 2, y + 0.09, z + 0.02, x + w / 2, y + 0.3, z + 0.24, body);
  for (const i of [-1, 1]) b.box(x + i * (w / 2) - 0.02, y, z - 0.26, x + i * (w / 2) + 0.02, y + 0.52, z + 0.26, side);
  const n = [1, 2, 2, 3][lvl];
  for (let i = 0; i < n; i++) {
    const gx = x + (i - (n - 1) / 2) * 0.28;
    b.cyl(gx, z - 0.13, 0.045, y + 0.22, y + 0.31, 8, mat(0x8d959a));
    b.beam([gx, y + 0.24, z - 0.14], [gx, y + 0.23, z - 0.34], 0.028, mat(0x2a211c));
    b.cyl(gx, z - 0.13, 0.03, y + 0.095, y + 0.15, 7, mat(0xffffff), mat(0x4a2f20));
  }
  const cups = Math.round(w / 0.085) - 1;
  for (let i = 0; i < cups; i++) for (let j = 0; j < 3; j++) if (s.r() < 0.85) b.cyl(x - w / 2 + 0.07 + i * 0.085, z - 0.12 + j * 0.1, 0.034, y + 0.5, y + 0.56 + (s.r() < 0.35 ? 0.05 : 0), 7, mat(0xffffff), null, 0.038);
  if (lvl === 3) {
    b.lathe(x, z, [[0.2, y + 0.5], [0.2, y + 0.78], [0.1, y + 0.92], [0.02, y + 0.96]], 14, mat(0xc99a45));
    b.lathe(x, z, [[0.205, y + 0.58], [0.21, y + 0.62], [0.205, y + 0.66]], 14, mat(0x7d3a2b));
    b.blob(x, y + 1.02, z, 0.05, 0.06, 0.05, 8, 5, mat(0xe2bb63));
  }
  // grinder
  const gx = x + w / 2 + 0.17;
  b.box(gx - 0.08, y, z - 0.12, gx + 0.08, y + 0.3, z + 0.12, mat(lvl ? 0x2c3035 : 0x50565b));
  b.cyl(gx, z, 0.05, y + 0.3, y + 0.48, 9, mat(0x5b3a28), mat(0x3a2519), 0.085);
}
function treats(s: Room, x0: number, x1: number, y: number, z: number, menu: string[], tiers = 2) {
  const { b, g } = s;
  const cake = menu.includes('cake');
  const sand = menu.includes('sandwich');
  b.box(x0, y, z - 0.24, x1, y + 0.03, z + 0.24, mat(0x3a332d));
  for (let t = 0; t < tiers; t++) {
    const yy = y + 0.04 + t * 0.24;
    b.box(x0 + 0.02, yy - 0.012, z - 0.2 + t * 0.04, x1 - 0.02, yy, z + 0.2, mat(0xe8edef));
    for (let x = x0 + 0.1; x < x1 - 0.07; x += 0.13) {
      for (const dz of [-0.09, 0.08]) {
        const k = s.r();
        if (k < 0.1) continue;
        if (cake && t === 1 && k < 0.6) {
          b.cyl(x, z + dz, 0.058, yy, yy + 0.07, 10, mat(s.pick([0xf4dfe0, 0x6b3f2a, 0xf6efdf, 0xe0a8a0])), mat(s.pick([0xffffff, 0xb8452f, 0x4a2a1c])));
          b.blob(x, yy + 0.085, z + dz, 0.016, 0.016, 0.016, 5, 3, mat(0xc23b3b));
        } else if (sand && t === 0 && k < 0.55) {
          b.box(x - 0.05, yy, z + dz - 0.045, x + 0.05, yy + 0.03, z + dz + 0.045, mat(0xdcab6b));
          b.box(x - 0.052, yy + 0.03, z + dz - 0.047, x + 0.052, yy + 0.045, z + dz + 0.047, mat(0x79a552));
          b.box(x - 0.05, yy + 0.045, z + dz - 0.045, x + 0.05, yy + 0.075, z + dz + 0.045, mat(0xdcab6b));
        } else if (k < 0.55) {
          for (const i of [-1, 0, 1]) b.blob(x + i * 0.03, yy + 0.028, z + dz + Math.abs(i) * 0.018, 0.028, 0.03 - Math.abs(i) * 0.006, 0.03, 6, 4, mat(i ? 0xc98a45 : 0xd99b52));
        } else if (k < 0.8) {
          b.cyl(x, z + dz, 0.028, yy, yy + 0.04, 7, mat(0x8a5a36), null, 0.038);
          b.blob(x, yy + 0.05, z + dz, 0.044, 0.03, 0.044, 7, 4, mat(s.pick([0x6b3f2a, 0xd9a55c, 0xb8674a])));
        } else b.lathe(x, z + dz, [[0.02, yy + 0.02], [0.034, yy], [0.05, yy + 0.02], [0.034, yy + 0.04], [0.02, yy + 0.02]], 9, mat(s.pick([0xe59aa8, 0x7a4a30, 0xf3e3c3, 0xd99b52])));
      }
    }
  }
  const h = y + 0.05 + tiers * 0.24;
  g.box(x0, y + 0.03, z - 0.24, x1, h, z + 0.24, mat(0xdff1f5, { em: 0.15 }));
  for (const x of [x0, x1]) b.box(x - 0.012, y, z - 0.25, x + 0.012, h, z + 0.25, mat(0x3a332d), { skip: '' });
  b.box(x0 - 0.012, h, z - 0.25, x1 + 0.012, h + 0.015, z + 0.1, mat(0x3a332d));
}

export function cafe(o: CafeLook): Room {
  const s = new Room(o.seed);
  const st = looks(o.brand)[o.style] ?? looks(o.brand).corner;
  const big = o.size > 1250 ? 2 : o.size > 780 ? 1 : 0;
  const [W, D] = [[6.6, 5.6], [8, 6.5], [9.8, 7.6]][big];
  const L = o.level;
  s.size(W, D, o.style === 'grand' ? 3.7 : o.style === 'loft' ? 3.6 : 3.2);
  s.night = o.late ? 0.78 : 0;
  s.floor(st.floor);
  const plainC = L === 0 ? mixColor(st.left.c, 0xcfc8bb, 0.35) : st.left.c;
  const doorZ = D - 1.55;
  const tall = o.style === 'loft' || o.style === 'green';
  const wy = tall ? 0.55 : 1.02;
  const wh = s.H - wy - (tall ? 0.4 : 0.55);
  const holes: Hole[] = [{ u: doorZ, y: 0, w: 1.05, h: 2.25, kind: 'door', frame: st.frame, view: 'city' }];
  const free = doorZ - 0.7;
  const n = free > 4 ? 2 : 1;
  for (let i = 0; i < n; i++) holes.push({ u: 0.45 + (free / n) * i, y: wy, w: free / n - 0.35, h: wh, frame: st.frame, cols: tall ? Math.round(free / n / 0.7) : 2, rows: tall ? 3 : 1, view: 'city' });
  s.wall('L', { m: { ...st.left, c: plainC }, base: L > 0 && st.base ? st.base : undefined, trim: st.trim, holes });
  s.wall('R', { m: st.right, base: L > 0 && st.base ? st.base : undefined, trim: st.trim });
  // a glass door that stands open
  s.both(0.02, 0, doorZ + 0.05, HALF - 1.9, (b, _, g) => {
    const f = mat(st.frame);
    b.box(0, 0.02, -0.02, 0.9, 0.2, 0.02, f).box(0, 0.2, -0.02, 0.09, 2.1, 0.02, f).box(0.81, 0.2, -0.02, 0.9, 2.1, 0.02, f).box(0, 2.02, -0.02, 0.9, 2.14, 0.02, f);
    g.box(0.09, 0.2, -0.008, 0.81, 2.02, 0.008, mat(0xd6eef2, { em: 0.2 }));
    b.box(0.78, 0.95, 0.02, 0.81, 1.25, 0.05, mat(0xc49a4a));
  });

  // ---------- behind the counter ----------
  const cx0 = 1.75;
  const cx1 = W - 0.55;
  const cz = 1.72;
  s.counter(0.9, 0.02, cx1, 0.5, 0.9, mat(shade(st.body.c, 0.86)), st.top);
  s.counter(cx0, cz, cx1, cz + 0.62, 1.04, st.body, st.top);
  if (o.style === 'express') s.b.box(cx0 - 0.005, 0.62, cz - 0.01, cx1 + 0.005, 0.78, cz + 0.626, mat(o.brand));
  if (o.style === 'grand' || L >= 3) s.b.box(cx0 - 0.01, 0.9, cz - 0.01, cx1 + 0.01, 0.94, cz + 0.632, mat(0xc79a45));
  const tillX = cx0 + 0.95;
  const mx = cx1 - 0.95;
  machine(s, mx, 1.04, cz + 0.31, o.equip, o.brand);
  const cx = (tillX + mx) / 2 + 0.05;
  treats(s, cx - 0.42 - big * 0.14, cx + 0.36 + big * 0.14, 1.04, cz + 0.31, o.menu, 2);
  // till, tips, cups
  s.b.at(tillX, 1.04, cz + 0.26, Math.PI, () => {
    s.b.box(-0.13, 0, -0.1, 0.13, 0.05, 0.1, mat(0x2f3439));
    s.b.push().translate(0, 0.05, 0).rotX(-0.5);
    s.b.box(-0.15, 0, -0.01, 0.15, 0.2, 0.01, mat(0xe8ecee)).box(-0.13, 0.015, 0.01, 0.13, 0.185, 0.012, mat(0x9ed3e6, { em: 0.6 }));
    s.b.pop();
  });
  s.b.cyl(tillX - 0.3, cz + 0.38, 0.05, 1.04, 1.18, 9, mat(0xd9e9ec), mat(0xc79a45));
  for (let i = 0; i < 3; i++) s.b.cyl(tillX - 0.62 + i * 0.11, cz + 0.2, 0.043, 1.04, 1.26 + s.r() * 0.16, 8, mat(i === 1 ? o.brand : 0xf4efe6), null, 0.05);
  // back wall: board, shelves, sink corner, fridge
  const midX = (0.9 + cx1) / 2;
  const bw = Math.min(2.6, (cx1 - 1) * 0.42);
  s.on('R', midX - bw * 0.62, 2.0, () => {
    const { b } = s;
    b.box(-bw / 2 - 0.05, -0.05, 0, bw / 2 + 0.05, 0.87, 0.04, mat(o.style === 'express' ? 0x15191d : st.wood));
    const k = 3;
    for (let i = 0; i < k; i++) {
      const a = -bw / 2 + (bw * i) / k;
      b.quad([a + 0.03, 0, 0.043], [a + bw / k - 0.03, 0, 0.043], [a + bw / k - 0.03, 0.82, 0.043], [a + 0.03, 0.82, 0.043], mat(st.board[0], { em: o.style === 'express' ? 0.5 : 0.05 }));
      b.box(a + 0.1, 0.66, 0.044, a + bw / k * 0.72, 0.73, 0.047, mat(i === 0 ? 0xe7b95a : st.board[1]));
      for (let j = 0; j < 4; j++) {
        b.box(a + 0.1, 0.12 + j * 0.13, 0.044, a + 0.12 + (bw / k) * (0.32 + s.r() * 0.2), 0.155 + j * 0.13, 0.047, mat(st.board[1]));
        b.box(a + bw / k - 0.2, 0.12 + j * 0.13, 0.044, a + bw / k - 0.1, 0.155 + j * 0.13, 0.047, mat(st.board[1]));
      }
    }
  });
  const sx = midX + bw * 0.62;
  const sl = Math.min(1.9, cx1 - sx + bw * 0.25);
  s.shelf('R', sx + 0.1, 1.45, sl, st.wood, st.goods, 0.32, 'mix');
  if (L >= 1) s.shelf('R', sx + 0.1, 1.95, sl, st.wood, st.goods, 0.32, 'jars');
  s.goods(1.0, midX - 0.2, 0.9, 0.24, 0.24, st.goods, 'mix');
  s.b.box(midX + 0.1, 0.9, 0.1, midX + 0.62, 1.24, 0.42, mat(0x3a3f45), { left: mat(0x22262a, { em: 0 }) });
  // fridge at the left end
  s.both(0.45, 0, 0.36, 0, (b, _, g) => {
    b.box(-0.36, 0, -0.32, 0.36, 1.95, 0.24, mat(o.style === 'grand' ? 0x3c2620 : 0xe7eaeb));
    b.box(-0.3, 0.28, 0.24, 0.3, 1.86, 0.246, mat(0xdff2f6, { em: 0.7 }));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) b.cyl(-0.23 + j * 0.115, 0.262, 0.035, 0.34 + i * 0.38, 0.54 + i * 0.38, 6, mat(s.pick([0xd98b3a, 0x7db391, 0xf4efe6, 0xc8502f, 0x5a86a8])));
    g.box(-0.31, 0.27, 0.3, 0.31, 1.87, 0.31, mat(0xffffff, { em: 0.2 }));
  });
  if (L >= 1) s.sign('L', 0.24 + 0.32, wy + wh + 0.05 > s.H - 0.5 ? s.H - 0.6 : wy + wh + 0.05, 0.42, o.brand, o.ink);
  s.sign('R', cx1 - 0.1, s.H - 0.86, 0.62, o.brand, o.ink);

  // ---------- seats ----------
  const lamps: [number, number][] = [];
  const seats: { x: number; z: number; yaw: number; y: number }[] = [];
  const set = (x: number, z: number, two = true, turn = 0) => {
    s.table(x, z, st.table === 'square' ? 0.36 : 0.35, o.style === 'grand' ? 0xf4efe6 : o.style === 'express' ? 0xffffff : st.wood, st.leg, st.table);
    const d = 0.62;
    for (const k of two ? [0, 1] : [0]) {
      const a = turn + k * Math.PI;
      const X = x + Math.sin(a) * d;
      const Z = z + Math.cos(a) * d;
      s.chair(X, Z, a + Math.PI, st.chair, st.seat, st.leg);
      seats.push({ x: X, z: Z, yaw: a + Math.PI, y: 0 });
    }
    if (s.r() < 0.7) s.mug(x + 0.1, 0.74, z - 0.08, 0xffffff);
    if (L >= 2) {
      s.b.cyl(x - 0.06, z + 0.02, 0.03, 0.74, 0.84, 7, mat(0xdfe9ea));
      s.b.blob(x - 0.06, 0.89, z + 0.02, 0.05, 0.05, 0.05, 6, 4, mat(s.pick([0xe59aa8, 0xf2c46d, 0xffffff])));
    }
    lamps.push([x, z]);
  };
  const zs = big === 2 ? [3.55, 5.15, 6.6] : big === 1 ? [3.6, 5.3] : [3.55, 4.75];
  const x0 = tillX + 1.35;
  const xs: number[] = [];
  for (let x = x0 + 0.35; x < W - 0.5; x += 1.55) xs.push(x);
  if (o.style === 'express') {
    // standing bar by the window and a few stools
    s.b.box(0.1, 1.02, 0.95, 0.5, 1.07, doorZ - 0.35, mat(0x2f353a));
    for (let z = 1.3; z < doorZ - 0.5; z += 0.72) {
      s.stool(0.78, z, 0.74, o.brand);
      seats.push({ x: 0.78, z, yaw: -HALF, y: 0.29 });
    }
    for (const [i, x] of xs.entries()) set(x, zs[0] + 0.15 + (i % 2) * 1.2, true, HALF);
  } else if (o.style === 'loft') {
    const z = zs[zs.length - 1] - 0.15;
    s.longTable(x0, z - 0.4, W - 0.45, z + 0.4, st.wood, st.leg);
    for (let x = x0 + 0.4; x < W - 0.6; x += 0.72) {
      for (const k of [-1, 1]) {
        s.stool(x, z + k * 0.66, 0.46, 0x9a6239, st.leg);
        seats.push({ x, z: z + k * 0.66, yaw: k < 0 ? 0 : Math.PI, y: 0 });
      }
    }
    s.laptop(x0 + 0.42, 0.75, z - 0.12, 0);
    lamps.push([x0 + 0.7, z], [W - 1.1, z]);
    if (big) for (const x of xs.slice(0, big + 1)) set(x, zs[0], true, HALF);
  } else {
    for (const [j, z] of zs.entries()) for (const [i, x] of xs.entries()) if (big < 2 || (i * 2 + j) % 5 !== 4) set(x, z, true, (i + j) % 2 ? HALF : 0.4);
  }
  if (o.style === 'grand') {
    s.bench(0.42, (doorZ + 0.9) / 2, HALF, doorZ - 1.3, st.seat, 0x3c2620);
    for (let z = 1.5; z < doorZ - 0.7; z += 1.35) {
      s.table(1.02, z, 0.3, 0xf4efe6, st.leg, 'marble');
      seats.push({ x: 0.5, z, yaw: HALF, y: 0 });
    }
  } else if (o.style !== 'express' && free > 2.4) {
    if (L >= 2) {
      const z = 0.45 + free / 2;
      s.sofa(0.62, z + 0.25, HALF, 1.45, o.style === 'loft' ? 0x9a5b38 : o.style === 'green' ? 0xe5b9a0 : 0x3f6f62, st.leg);
      s.table(1.42, z + 0.25, 0.3, st.wood, st.leg, 'round', 0.42);
      seats.push({ x: 0.68, z, yaw: HALF, y: 0 });
      s.mug(1.42, 0.42, z + 0.2);
      s.roundRug(1.25, z + 0.25, 0.95, o.style === 'green' ? 0xf3e3cd : 0xb8674a, o.style === 'green' ? 0xd98b6a : 0xe8d3b0);
    } else {
      set(0.75, 0.45 + free / 2 + 0.3, true, 0);
    }
  }
  // ---------- light and life ----------
  const every = L >= 2 ? 0.95 : 1.35;
  for (let x = cx0 + 0.4; x < cx1 - 0.2; x += every) s.pendant(x, cz + 0.3, 2.12, st.lamp, st.hang === 'tube' ? 'tube' : st.hang);
  if (L >= 4 && o.style !== 'express') s.chandelier((x0 + W) / 2, (zs[0] + zs[zs.length - 1]) / 2, 2.35, 0.55, st.lamp);
  else if (L >= 1) for (const [x, z] of lamps.slice(0, 5)) s.pendant(x, z, 2.0, st.lamp, st.hang === 'tube' ? 'globe' : st.hang);
  if (L >= 1) s.plant(W - 0.42, cz + 1.3, 1.1, o.style === 'green' ? 'palm' : 'fig', o.style === 'loft' ? 0x3a3f45 : 0xe9dfcf);
  if (L >= 2) s.plant(0.38, doorZ - 0.28, 0.9, 'snake', o.style === 'grand' ? 0xc79a45 : 0xd98b6a);
  if (L >= 3) s.plant(0.42, D - 0.26, 0.8, 'fern', o.style === 'grand' ? 0xc79a45 : 0xe9dfcf);
  if (o.style === 'green') {
    for (let i = 0; i < 3 + L * 2; i++) s.hanging(0.4 + s.r() * 0.9, 0.6 + (doorZ - 0.6) * ((i + 0.5) / (3 + L * 2)), 2.15 + s.r() * 0.4, 0.8 + s.r() * 0.4);
    for (let i = 0; i < 2 + L; i++) s.plant(0.35, 0.9 + ((doorZ - 1.2) * i) / (2 + L), 0.7 + s.r() * 0.5, i % 2 ? 'fern' : 'palm', s.pick([0xe9dfcf, 0xd98b6a, 0xffffff]));
  }
  if (o.style === 'loft' && L >= 1) {
    s.b.push().translate(0, s.H - 0.34, 2.9).rotZ(-HALF);
    s.b.cyl(0, 0, 0.17, 0, W - 0.1, 12, mat(0xb4babd, { pat: PAT.CORRUGATED, cw: 0.1, ch: 1 }), mat(0x8d959a));
    s.b.pop();
  }
  s.clock('L', doorZ - 0.32, s.H - 0.62, 0.19, st.frame === 0xffffff ? 0x4d7a6d : st.frame);

  // ---------- people ----------
  const crew = Math.min(4, Math.max(1, Math.round(o.staff / 1.6)));
  s.figure(tillX, cz - 0.38, 0, { role: 'barista', brand: o.brand, pose: 6, tag: 'till' });
  if (crew > 1) s.figure(mx, cz - 0.42, 0, { role: 'barista', brand: o.brand, pose: 2 });
  if (crew > 2) s.figure(cx, cz - 0.75, Math.PI, { role: 'barista', brand: o.brand, pose: 2 });
  if (crew > 3) {
    const zz = zs[0] + 0.75;
    s.figure(x0, zz, HALF, {
      role: 'barista', brand: o.brand, item: 5,
      loop: [{ x: tillX + 0.4, z: cz - 0.75, go: 3, stay: 3, yaw: Math.PI, item: 0 }, { x: 1.35, z: cz - 0.4, go: 2 }, { x: 1.35, z: 2.9, go: 1.6 }, { x: x0 + 0.2, z: zz, go: 3, item: 5, stay: 1.6, yaw: 0 }, { x: W - 0.9, z: zz, go: 2, item: 5, stay: 1.6, yaw: 0 }, { x: 1.35, z: 2.9, go: 4, item: 0 }, { x: 1.35, z: cz - 0.4, go: 1.6 }],
    });
  }
  guests(s, o, { tillX, mx, front: cz + 1.12, doorZ: doorZ + 0.52, D, seats, x0 });
  s.till = [tillX, 1.5, cz + 0.5];
  return s;
}

/** Guests walk one round, each a few seconds behind the one before, so the queue moves up like a real one. */
function guests(s: Room, o: CafeLook, p: { tillX: number; mx: number; front: number; doorZ: number; D: number; seats: { x: number; z: number; yaw: number; y: number }[]; x0: number }) {
  const step = 3.4;
  const room = Math.floor((p.D - 0.5 - p.front) / 0.78);
  const q = Math.max(1, Math.min(room, Math.round(o.util * 4.2)));
  if (o.util > 0.02) {
    const loop: Stop[] = [{ x: -0.7, z: p.doorZ, go: 0, item: 0 }, { x: 0.8, z: p.doorZ, go: 1.6 }];
    const last = p.front + (q - 1) * 0.78;
    loop.push({ x: p.tillX - 0.05, z: Math.min(p.D - 0.3, last + 0.1), go: step - 1.6, yaw: Math.PI });
    for (let i = q - 1; i >= 1; i--) loop.push({ x: p.tillX, z: p.front + i * 0.78, go: 0.7, stay: step - 0.7, yaw: Math.PI });
    loop.push({ x: p.tillX, z: p.front, go: 0.7, stay: step - 0.7, yaw: Math.PI });
    loop.push({ x: p.mx, z: p.front - 0.05, go: 1.6, stay: step * 2 - 1.6, yaw: Math.PI });
    loop.push({ x: p.mx, z: p.front + 0.42, go: 0.6, item: 1 });
    loop.push({ x: p.tillX + 0.75, z: p.front + 0.42, go: 1.9, item: 1 });
    loop.push({ x: p.tillX - 0.85, z: Math.min(p.D - 0.35, p.doorZ + 0.18), go: 2.5, item: 1 });
    loop.push({ x: 0.5, z: p.doorZ + 0.1, go: 1.6, item: 1 });
    loop.push({ x: -0.7, z: p.doorZ, go: 1.2, item: 1 });
    const all = loop.reduce((t, l) => t + l.go + (l.stay ?? 0), 0);
    const n = Math.max(1, Math.floor(all / step));
    loop[loop.length - 1].stay = Math.max(0, n * step - all + (all < n * step ? 0 : 0));
    const total = loop.reduce((t, l) => t + l.go + (l.stay ?? 0), 0);
    for (let i = 0; i < n; i++) s.figure(0, 0, 0, { loop, at: (i * total) / n, tag: 'guest' });
    s.rate = total / n;
  }
  const sit = Math.min(p.seats.length, Math.round(p.seats.length * Math.min(0.92, 0.12 + o.util * 0.75)));
  const free = [...p.seats];
  for (let i = 0; i < sit; i++) {
    const t = free.splice(Math.floor(s.r() * free.length), 1)[0];
    const k = s.r();
    s.figure(t.x, t.z, t.yaw, { y: t.y, pose: k < 0.35 ? 3 : 1, item: 0, tag: 'seat' });
    if (k < 0.35) s.laptop(t.x + Math.sin(t.yaw) * 0.5, 0.745 + t.y, t.z + Math.cos(t.yaw) * 0.5, t.yaw);
  }
}

/** Before the doors open: dust, ladders and people in yellow. */
export function works(kind: string, left: number, total: number, brand: number, ink: number, seed: number): Room {
  const s = new Room(seed);
  const big = kind === 'hotel' || kind === 'airline' ? 1.5 : kind === 'taxi' ? 1.3 : 1;
  const W = 7.4 * big;
  const D = 6 * big;
  const done = 1 - left / Math.max(1, total);
  s.size(W, D, 3.2 * (big > 1 ? 1.25 : 1));
  s.floor(mat(0xb9b2a6, { pat: PAT.PAVEMENT, cw: 2, ch: 2 }));
  const bare = mat(0xc9b9a2, { pat: PAT.TILES, c2: 0xbfae96, cw: 1.2, ch: 2.4, fx: 0.25 });
  const paint = mixColor(0xf0e8d8, brand, 0.12);
  s.wall('L', { m: done > 0.5 ? mat(paint) : bare, holes: [{ u: D - 1.9, y: 0, w: 1.2, h: 2.3, kind: 'door', view: 'city', frame: 0xd8c7a8 }, { u: 0.8, y: 0.9, w: D - 3.6, h: 1.7, view: 'city', frame: 0xd8c7a8 }] });
  s.wall('R', { m: bare });
  if (done > 0.2) s.b.quad([0.2, 0.12, 0.004], [W * Math.min(0.92, done), 0.12, 0.004], [W * Math.min(0.92, done) - 0.3, s.H - 0.1, 0.004], [0.2, s.H - 0.1, 0.004], mat(paint));
  s.n.box(W * 0.3, 0, D * 0.3, W * 0.86, 0.012, D * 0.86, mat(0xe7eef0));
  const { b } = s;
  // ladder with a painter
  const lx = W * 0.42;
  for (const k of [-1, 1]) {
    b.beam([lx - 0.25, 0, 0.75 + k * 0.42], [lx - 0.18, 1.7, 0.75], 0.045, mat(0xe0b23c));
    b.beam([lx + 0.25, 0, 0.75 + k * 0.42], [lx + 0.18, 1.7, 0.75], 0.045, mat(0xe0b23c));
  }
  for (let i = 1; i < 6; i++) b.box(lx - 0.24, i * 0.28, 0.75 + 0.42 * (1 - i / 6.2), lx + 0.24, i * 0.28 + 0.03, 0.8 + 0.42 * (1 - i / 6.2), mat(0xe0b23c));
  s.figure(lx, 0.78, Math.PI, { role: 'work', pose: 6, y: 1.12 });
  // buckets, boards, crates
  for (const [x, z, c] of [[lx + 0.8, 0.9, brand], [lx + 1.05, 1.15, 0xf4efe2], [lx + 0.9, 1.35, 0x4d7a6d]]) b.cyl(x, z, 0.12, 0, 0.26, 10, mat(0xd9dddf), mat(c));
  for (let i = 0; i < 7; i++) b.box(W * 0.62, i * 0.05, D * 0.62, W * 0.62 + 2, i * 0.05 + 0.045, D * 0.62 + 0.75, mat(i % 2 ? 0xd9b27c : 0xcda268));
  for (const x of [W * 0.3, W * 0.3 + 1.1]) {
    b.beam([x, 0.8, D * 0.62], [x, 0, D * 0.62 - 0.3], 0.05, mat(0xb98654));
    b.beam([x, 0.8, D * 0.62], [x, 0, D * 0.62 + 0.3], 0.05, mat(0xb98654));
  }
  b.box(W * 0.3 - 0.2, 0.8, D * 0.62 - 0.14, W * 0.3 + 1.3, 0.84, D * 0.62 + 0.14, mat(0xe0bd8a));
  s.figure(W * 0.3 + 0.5, D * 0.62 - 0.55, 0, { role: 'work', pose: 2 });
  s.box3(W - 0.8, 1.0, 0.9, 0.75, 0.8, 0xc49a68).box3(W - 0.85, 1.05, 0.6, 0.5, 0.55, 0xd0a976, 0.3, 0.75).box3(W - 1.9, 0.75, 0.7, 0.55, 0.6, 0xc49a68, -0.15);
  s.figure(W * 0.7, D * 0.4, 0.9, { role: 'work', pose: 0, item: 4 });
  for (const [x, z] of [[W * 0.2, D - 0.5], [W * 0.42, D - 0.4]]) {
    b.box(x - 0.16, 0, z - 0.16, x + 0.16, 0.03, z + 0.16, mat(0xd9682b));
    b.lathe(x, z, [[0.12, 0.03], [0.07, 0.28]], 9, mat(0xe7702c));
    b.lathe(x, z, [[0.072, 0.28], [0.05, 0.38]], 9, mat(0xf4f0e6));
    b.lathe(x, z, [[0.05, 0.38], [0.025, 0.5], [0, 0.51]], 9, mat(0xe7702c));
  }
  // the sign waits under plastic
  s.sign('R', W * 0.78, s.H * 0.55, 0.8, done > 0.6 ? brand : 0xb9b2a6, done > 0.6 ? ink : 0x9d968a);
  return s;
}
