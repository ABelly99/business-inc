/** Hotels: the lobby below, a gallery with rooms above. */
import { type Mat, mat, mixColor, PAT, shade } from '../gfx/mesh';
import { HALF, type Hole, Room, type Stop } from './kit';
import { piano } from './things';

export interface HotelLook {
  star: number;
  amen: string[];
  util: number;
  staff: number;
  brand: number;
  ink: number;
  seed: number;
}
interface Look {
  floor: Mat;
  wall: Mat;
  base: Mat | null;
  trim: number;
  wood: number;
  top: number;
  metal: number;
  sofa: number;
  rug: [number, number];
  lamp: number;
}
const LOOKS: Record<number, Look> = {
  2: { floor: mat(0x7e97a3, { pat: PAT.TILES, c2: 0x748c98, cw: 0.7, ch: 0.7, fx: 1 }), wall: mat(0xefe3c4), base: null, trim: 0xb99b6b, wood: 0xb98a55, top: 0xe8ddc8, metal: 0x9aa2a7, sofa: 0x4f7f8f, rug: [0xb0563c, 0xe0c090], lamp: 0xe8ddc8 },
  3: { floor: mat(0xc9bda9, { pat: PAT.PLANKS, c2: 0xb9ab94, cw: 1.4, ch: 0.2 }), wall: mat(0xe9e2d3), base: mat(0x8b6a4a, { pat: PAT.CORRUGATED, cw: 0.13, ch: 1 }), trim: 0x5a4332, wood: 0x8b6a4a, top: 0xf2ece0, metal: 0x3a3f45, sofa: 0xc9803f, rug: [0x46606a, 0x8fa9ab], lamp: 0x3a3f45 },
  4: { floor: mat(0x8f6a4a, { pat: PAT.HERRINGBONE, c2: 0x7c5a3d, cw: 0.62, ch: 0.62 }), wall: mat(0x23474a), base: mat(0x1c393c, { pat: PAT.TILES, c2: 0x1c393c, cw: 0.7, ch: 1.02, fx: 0 }), trim: 0xc79a45, wood: 0x5b3c2a, top: 0xe9e2d6, metal: 0xc79a45, sofa: 0xc96a4a, rug: [0xe7d8bd, 0xb98a55], lamp: 0xc79a45 },
  5: { floor: mat(0xf0eadf, { pat: PAT.TILES, c2: 0xcfc2ae, cw: 0.9, ch: 0.9, fx: 1 }), wall: mat(0xe9d9b8, { pat: PAT.WALLPAPER, c2: 0xdcc695, cw: 0.42, ch: 0.42, fx: 0.8 }), base: mat(0x6f2a33, { pat: PAT.TILES, c2: 0x6f2a33, cw: 0.8, ch: 1.02, fx: 0 }), trim: 0xc79a45, wood: 0x4a2a22, top: 0xf6f1e6, metal: 0xd2a54b, sofa: 0x7d2f3a, rug: [0x8f2f3a, 0xd2a54b], lamp: 0xd2a54b },
};
export function hotel(o: HotelLook): Room {
  const s = new Room(o.seed);
  const L = LOOKS[o.star] ?? LOOKS[3];
  const W = 10.6;
  const D = 8.4;
  const H = 5.3;
  const G = 2.75;
  s.size(W, D, H);
  s.night = 0.62;
  s.floor(L.floor);
  const doorZ = D - 2.3;
  const arch: Hole[] = [{ u: doorZ, y: 0, w: 1.5, h: 2.5, kind: 'door', frame: L.metal, view: 'city' }];
  for (let i = 0; i < 2; i++) arch.push({ u: 0.7 + i * 2.55, y: 0.75, w: 2, h: o.star >= 4 ? 3.7 : 1.7, frame: L.trim, cols: 2, rows: o.star >= 4 ? 3 : 1, view: 'city' });
  s.wall('L', { m: L.wall, base: L.base ?? undefined, trim: L.trim, holes: arch });
  const doors: Hole[] = [];
  const n = 4;
  const lift = W - 1.75;
  for (let i = 0; i < n; i++) doors.push({ u: 0.7 + i * 2.05, y: G + 0.02, w: 0.92, h: 1.95, kind: 'door', frame: L.trim, view: 'light' });
  doors.push({ u: lift, y: 0, w: 1.15, h: 2.2, kind: 'door', frame: L.metal, view: 'light' }, { u: lift, y: G + 0.02, w: 1.15, h: 2.0, kind: 'door', frame: L.metal, view: 'dark' });
  s.wall('R', { m: L.wall, base: L.base ?? undefined, trim: L.trim, holes: doors });
  const { b } = s;
  // gallery
  const gz = 1.5;
  s.n.quad([0, G, gz], [W, G, gz], [W, G, 0], [0, G, 0], mat(mixColor(L.rug[0], 0x000000, 0.1), { pat: PAT.FLAT }));
  b.box(0, G - 0.2, 0, W, G - 0.004, gz, mat(shade(L.wood, 0.9)), { left: mat(L.trim) });
  for (let i = 0; i < n; i++) {
    const x = 0.7 + i * 2.05;
    const open = i === 1 ? 1.2 : 0;
    s.b.at(x + 0.06, G, 0.02, -open, () => {
      b.box(0, 0.02, -0.03, 0.8, 1.9, 0.015, mat(L.wood));
      b.box(0.1, 1.05, 0.016, 0.7, 1.75, 0.026, mat(shade(L.wood, 1.18))).box(0.1, 0.2, 0.016, 0.7, 0.92, 0.026, mat(shade(L.wood, 1.18)));
      b.blob(0.72, 0.98, 0.05, 0.03, 0.03, 0.03, 6, 4, mat(L.metal));
      b.box(0.32, 1.42, 0.027, 0.48, 1.54, 0.034, mat(L.metal));
    });
    if (i < n - 1) {
      const u = x + 1.48;
      if (o.star >= 3) s.on('R', u, G + 1.35, () => { b.box(-0.03, -0.06, 0, 0.03, 0.06, 0.1, mat(L.metal)); s.n.push().translate(u, G + 1.35, 0); s.n.lathe(0, 0.12, [[0.07, 0], [0.11, 0.17]], 9, mat(0xffe5ae, { em: 0.9 })); s.n.pop(); });
      if (o.star >= 4) s.picture('R', u, G + 0.75, 0.4, 0.4, L.metal, s.pick([0x2f5f73, 0xb0563c, 0x6d8a5b]), 0xe9c98a, i % 3);
    }
  }
  for (let x = 0.06; x <= W + 0.01; x += 0.19) b.box(x - 0.012, G, gz - 0.05, x + 0.012, G + 0.86, gz - 0.026, mat(L.metal), { skip: 'tbLR' });
  b.box(0, G + 0.86, gz - 0.08, W, G + 0.92, gz + 0.01, mat(L.wood));
  for (const x of o.star >= 4 ? [0.35, W * 0.36, W * 0.7] : [W * 0.5]) {
    if (o.star === 5) {
      const y = G - 0.2;
      b.lathe(x, gz - 0.12, [[0.2, 0], [0.2, 0.16], [0.14, 0.26], [0.125, y - 0.3], [0.17, y - 0.12], [0.2, y - 0.1], [0.2, y]], 14, mat(0xf4ede0));
    } else b.cyl(x, gz - 0.12, 0.07, 0, G - 0.2, 10, mat(L.metal), null);
  }
  // reception
  const rx0 = 1.7;
  const rx1 = 5.2;
  s.counter(rx0, 1.55, rx1, 2.12, 1.08, mat(L.wood, { pat: PAT.TILES, c2: shade(L.wood, 0.92), cw: 0.58, ch: 0.98, fx: 0.4 }), L.top);
  if (o.star >= 4) b.box(rx0 - 0.02, 0.1, 1.53, rx1 + 0.02, 0.16, 2.14, mat(L.metal));
  s.on('R', (rx0 + rx1) / 2 - 0.4, 0.95, () => {
    b.box(-1.1, 0, 0, 0.7, 1.45, 0.16, mat(shade(L.wood, 0.85)));
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) {
      const x = -1.02 + i * 0.215;
      const y = 0.08 + j * 0.27;
      b.box(x, y, 0.16, x + 0.18, y + 0.22, 0.165, mat(shade(L.wood, 0.55)));
      if (s.r() < 0.35 + (1 - o.util) * 0.5) b.box(x + 0.07, y + 0.04, 0.166, x + 0.11, y + 0.17, 0.19, mat(L.metal));
      else if (s.r() < 0.4) b.box(x + 0.03, y + 0.01, 0.166, x + 0.15, y + 0.14, 0.18, mat(0xf6f1e6));
    }
  });
  b.at(3.3, G - 0.32, gz + 0.02, 0, () => s.emblem(1.15, o.brand, o.ink));
  s.monitor(2.35, 1.08, 1.8, Math.PI, 0.42).monitor(4.3, 1.08, 1.8, Math.PI, 0.42);
  s.b.lathe(3.35, 1.85, [[0.07, 1.08], [0.075, 1.1], [0.05, 1.13], [0, 1.15]], 10, mat(L.metal));
  s.b.cyl(5.0, 1.85, 0.09, 1.08, 1.3, 10, mat(0xe9e2d6), null, 0.06);
  for (let i = 0; i < 6; i++) b.blob(5.0 + Math.cos(i) * 0.09, 1.38 + (i % 3) * 0.05, 1.85 + Math.sin(i) * 0.09, 0.055, 0.055, 0.055, 6, 4, mat(s.pick([0xf4dfe0, 0xe59aa8, 0xffffff, 0xd9596a])));
  // lift doors
  b.box(lift + 0.07, 0, -0.08, lift + 0.36, 2.12, -0.05, mat(shade(L.metal, 1.1))).box(lift + 0.8, 0, -0.08, lift + 1.08, 2.12, -0.05, mat(shade(L.metal, 1.1)));
  s.n.box(lift + 0.42, 2.3, 0, lift + 0.72, 2.42, 0.03, mat(0xffc15a, { em: 1 }));
  // sitting area by the windows
  const sz = 3.05;
  s.rug(2.0, sz, 2.7, 3.3, L.rug[0], L.rug[1], o.star === 5 ? PAT.WALLPAPER : PAT.FLAT);
  s.sofa(0.85, sz, HALF, 2.0, L.sofa, L.metal);
  s.sofa(2.1, sz - 1.35, 0, 0.95, o.star >= 4 ? shade(L.sofa, 0.8) : L.rug[1], L.metal);
  s.sofa(2.1, sz + 1.35, Math.PI, 0.95, o.star >= 4 ? shade(L.sofa, 0.8) : L.rug[1], L.metal);
  s.table(2.1, sz, 0.42, o.star >= 4 ? 0xf4efe6 : L.wood, L.metal, o.star >= 4 ? 'marble' : 'round', 0.42);
  s.mug(2.0, 0.42, sz + 0.12).mug(2.24, 0.42, sz - 0.1);
  s.b.box(2.05, 0.42, sz - 0.02, 2.25, 0.44, sz + 0.24, mat(o.brand));
  s.floorLamp(0.42, sz - 1.4, L.metal).plant(0.42, sz + 1.5, 1.35, o.star >= 4 ? 'palm' : 'fig', o.star >= 4 ? L.metal : 0xe9dfcf);
  const seats = [{ x: 0.95, z: sz - 0.45, yaw: HALF }, { x: 0.95, z: sz + 0.4, yaw: HALF }, { x: 2.1, z: sz - 1.3, yaw: 0 }, { x: 2.1, z: sz + 1.3, yaw: Math.PI }];
  // the front right corner belongs to whatever the house is proud of
  const A = new Set(o.amen);
  const px = 7.6;
  const pz = 5.5;
  const bar = (x0: number, x1: number, z: number) => {
    s.counter(x0, z, x1, z + 0.55, 1.1, mat(shade(L.wood, 0.85), { pat: PAT.CORRUGATED, cw: 0.16, ch: 1 }), L.top);
    b.box(x0, 0, z - 1.25, x1, 0.9, z - 0.95, mat(shade(L.wood, 0.7)), { top: mat(L.top) });
    b.box(x0, 0.9, z - 1.25, x1, 1.95, z - 1.2, mat(shade(L.wood, 0.6)));
    for (const y of [0.92, 1.28, 1.62]) {
      b.box(x0, y - 0.03, z - 1.22, x1, y, z - 1.0, mat(L.metal));
      s.goods(x0 + 0.05, x1 - 0.05, y, z - 1.1, 0.3, [0x7db391, 0xc8773d, 0xe7dcc3, 0x74303a, 0x2f5f73, 0xd9a441], 'jars');
    }
    for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.62) {
      s.stool(x, z + 0.95, 0.76, L.sofa, L.metal);
      seats.push({ x, z: z + 0.95, yaw: Math.PI });
    }
    s.figure((x0 + x1) / 2, z - 0.42, 0, { role: 'barista', brand: 0x2b2622, pose: 2 });
    for (let x = x0 + 0.5; x < x1; x += 0.9) s.pendant(x, z + 0.3, 2.05, L.metal, 'globe');
  };
  if (A.has('bar') || A.has('club')) bar(W - 3.1, W - 0.35, pz - 0.1);
  else if (A.has('breakfast') || A.has('restaurant')) {
    s.counter(W - 0.95, 3.4, W - 0.35, 6.1, 0.92, mat(L.wood), 0xffffff);
    for (let z = 3.65; z < 6; z += 0.42) {
      b.cyl(W - 0.65, z, 0.15, 0.92, 0.95, 12, mat(0xdfe4e6));
      for (let i = 0; i < 4; i++) b.blob(W - 0.65 + Math.cos(i * 1.6) * 0.07, 0.99, z + Math.sin(i * 1.6) * 0.07, 0.05, 0.04, 0.05, 6, 4, mat(s.pick([0xd99b52, 0xe7702c, 0x8fae4a, 0xc23b3b, 0xf2c46d])));
    }
  }
  if (A.has('breakfast') || A.has('restaurant') || A.has('work')) {
    for (const [x, z] of [[px - 0.9, pz + 1.7], [px + 1.0, pz + 1.9]]) {
      s.table(x, z, 0.42, A.has('restaurant') ? 0xf6f1e6 : L.wood, L.metal, 'round');
      for (const k of [0, 1]) {
        const a = 0.5 + k * Math.PI;
        const X = x + Math.sin(a) * 0.7;
        const Z = z + Math.cos(a) * 0.7;
        s.chair(X, Z, a + Math.PI, o.star >= 4 ? 'velvet' : 'wood', o.star >= 4 ? L.sofa : 0x9a6239, L.metal);
        seats.push({ x: X, z: Z, yaw: a + Math.PI });
      }
      s.mug(x + 0.12, 0.74, z);
      if (A.has('work')) s.laptop(x - 0.1, 0.74, z + 0.1, 0.5);
    }
  } else if (!A.has('bar') && !A.has('club')) {
    // a plain house still has a rack of leaflets and a bench
    s.bench(px + 1.4, pz + 1.2, -HALF, 2.0, L.sofa, L.wood, 0.9);
    seats.push({ x: px + 1.36, z: pz + 0.8, yaw: -HALF }, { x: px + 1.36, z: pz + 1.6, yaw: -HALF });
    s.plant(W - 0.45, pz - 0.5, 1.2, 'fig');
  }
  if (o.star === 5) {
    piano(s, 4.8, 6.6, 0.5);
    s.stool(4.8 - 0.62, 6.6 - 1.12, 0.48, 0x7d2f3a, 0x17181b);
    s.figure(4.8 - 0.62, 6.6 - 1.12, 0.5, { role: 'suit', pose: 3 });
    s.chandelier(5.4, 4.6, 3.1, 0.95, L.metal);
  } else if (o.star === 4) s.chandelier(5.2, 4.8, 3.2, 0.62, L.metal);
  else for (const x of [3, 5.4, 7.8]) s.pendant(x, 4.4, 3.2, L.lamp, o.star === 3 ? 'dome' : 'globe');
  if (o.star >= 4) {
    s.n.box(1.5, 0.004, doorZ + 0.2, 5.1, 0.012, doorZ + 1.3, mat(L.rug[1])).box(1.5, 0.006, doorZ + 0.27, 5.1, 0.016, doorZ + 1.23, mat(L.rug[0]));
    s.n.box(0, 0.004, doorZ + 0.2, 1.5, 0.012, doorZ + 1.3, mat(L.rug[1])).box(0, 0.006, doorZ + 0.27, 1.5, 0.016, doorZ + 1.23, mat(L.rug[0]));
  }
  // luggage cart
  s.b.at(6.3, 0, 2.6, 0.3, () => {
    b.box(-0.5, 0.18, -0.3, 0.5, 0.24, 0.3, mat(shade(L.rug[0], 0.9)));
    for (const [x, z] of [[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]]) b.cyl(x, z, 0.06, 0.04, 0.18, 8, mat(0x26282b));
    for (const x of [-0.46, 0.46]) b.beam([x, 0.24, 0], [x, 1.6, 0], 0.035, mat(L.metal));
    b.beam([-0.46, 1.6, 0], [0.46, 1.6, 0], 0.035, mat(L.metal));
    b.box(-0.4, 0.24, -0.2, 0.05, 0.62, 0.2, mat(0x8a4b32)).box(0.1, 0.24, -0.22, 0.42, 0.78, 0.18, mat(0x3f5d6b)).box(-0.36, 0.62, -0.17, 0.0, 0.84, 0.15, mat(0xd9a441));
  });
  // ---------- people ----------
  s.figure(2.45, 1.12, 0, { role: 'crew', brand: o.brand, pose: 2 });
  if (o.staff > 8) s.figure(4.35, 1.12, 0, { role: 'crew', brand: o.brand, pose: 6 });
  if (o.star >= 4) s.figure(0.75, doorZ - 0.32, HALF, { role: 'crew', brand: 0x7d2f3a, pose: 0, hair: 4 });
  // housekeeping walks the gallery with towels
  s.figure(1, 1.1, 0, { role: 'crew', brand: 0x8fa9ab, item: 0, loop: [{ x: 0.9, z: 1.05, y: G, go: 0, stay: 3, yaw: Math.PI, pose: 2 }, { x: 5, z: 1.05, y: G, go: 5, stay: 4, yaw: Math.PI, pose: 2 }, { x: 7.4, z: 1.05, y: G, go: 3.4, stay: 3, yaw: Math.PI, pose: 2 }, { x: 0.9, z: 1.05, y: G, go: 8 }] });
  const lx = lift + 0.58;
  const dz = doorZ + 0.75;
  const inn: Stop[] = [{ x: -0.8, z: dz, go: 0, item: 2 }, { x: 1.6, z: dz, go: 2.6, item: 2 }, { x: 3.4, z: 3.3, go: 4, stay: 3.4, yaw: Math.PI, item: 2 }, { x: 3.4, z: 2.62, go: 0.8, stay: 6, yaw: Math.PI, item: 2 }, { x: 4.6, z: 3.2, go: 1.6, item: 2 }, { x: lx, z: 2.2, go: 4.2, item: 2 }, { x: lx, z: 0.6, go: 1.7, stay: 1.6, yaw: Math.PI, item: 2 }, { x: lx, z: -0.7, go: 1.2, stay: 4, item: 2 }];
  const out: Stop[] = [{ x: lx, z: -0.7, go: 0, item: 3 }, { x: lx, z: 1.3, go: 2, item: 3 }, { x: 5.6, z: 4.4, go: 4.4, item: 3 }, { x: 1.6, z: dz, go: 4.2, item: 3 }, { x: -0.8, z: dz, go: 2.2, stay: 5, item: 3 }];
  const up: Stop[] = [{ x: lx, z: -0.7, y: G, go: 0, item: 2 }, { x: lx, z: 0.95, y: G, go: 1.6, item: 2 }, { x: 5.3, z: 0.95, y: G, go: 4, item: 2, stay: 1.4, yaw: Math.PI }, { x: 5.3, z: -0.6, y: G, go: 1.4, item: 2, stay: 12 }];
  const k = Math.max(1, Math.round(o.util * 4));
  const T = inn.reduce((t, l) => t + l.go + (l.stay ?? 0), 0);
  for (let i = 0; i < k; i++) s.figure(0, 0, 0, { loop: inn, at: (T * i) / k });
  for (let i = 0; i < Math.ceil(k / 2); i++) s.figure(0, 0, 0, { loop: out, at: i * 9 + 3 });
  if (o.util > 0.25) s.figure(0, 0, 0, { loop: up, at: 2 });
  for (const t of seats) if (s.r() < 0.2 + o.util * 0.6) s.figure(t.x, t.z, t.yaw, { pose: 1, item: 0, y: t.z > 5 && A.has('bar') && t.yaw === Math.PI ? 0.3 : 0 });
  return s;
}
