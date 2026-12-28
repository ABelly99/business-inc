/** The taxi depot: bays, a lift, the dispatcher behind glass. */
import { mat, PAT, shade } from '../gfx/mesh';
import { HALF, Room, type Stop } from './kit';

export interface GarageLook {
  /** model id → number of cars */
  fleet: Record<string, number>;
  util: number;
  brand: number;
  ink: number;
  seed: number;
}
const BODY: Record<string, string> = { used: 'cab', hybrid: 'cab', ev: 'ev', van: 'van', exec: 'limo', robo: 'ev' };
export function garage(o: GarageLook): Room {
  const s = new Room(o.seed);
  const total = Object.values(o.fleet).reduce((a, b) => a + b, 0);
  const W = 15.5;
  const D = 12.2;
  s.size(W, D, 4.6);
  s.night = 0.5;
  s.floor(mat(0x9b9d9e, { pat: PAT.PAVEMENT, cw: 3, ch: 3 }));
  const { b, n } = s;
  const aisle = 7.7;
  s.wall('L', {
    m: mat(0xc8ccca, { pat: PAT.BRICK, c2: 0xb9bdbb, cw: 0.6, ch: 0.24 }), base: mat(o.brand), baseH: 1.05, trim: shade(o.brand, 0.7),
    holes: [{ u: aisle - 1.9, y: 0, w: 3.9, h: 3.2, kind: 'door', frame: 0x4a5056, view: 'city' }, { u: 1.0, y: 1.9, w: 4.2, h: 1.5, frame: 0x4a5056, cols: 6, rows: 2, view: 'city' }],
  });
  s.wall('R', { m: mat(0xc8ccca, { pat: PAT.BRICK, c2: 0xb9bdbb, cw: 0.6, ch: 0.24 }), base: mat(o.brand), baseH: 1.05, trim: shade(o.brand, 0.7) });
  // rolled-up door
  b.push().translate(0.28, 3.42, aisle - 1.95).rotX(HALF);
  b.cyl(0, 0, 0.24, 0, 4.0, 12, mat(0x8d959a, { pat: PAT.CORRUGATED, cw: 0.1, ch: 1 }));
  b.pop();
  // bays along the back wall
  const bays = 4;
  const bw = 2.55;
  const bx = 0.55;
  const line = mat(0xf3c53c);
  for (let i = 0; i <= bays; i++) n.box(bx + i * bw - 0.05, 0.002, 0.5, bx + i * bw + 0.05, 0.008, 5.6, line);
  n.quad([0, 0.004, aisle + 2.0], [W, 0.004, aisle + 2.0], [W, 0.004, aisle + 1.86], [0, 0.004, aisle + 1.86], line);
  for (let i = 0; i < 9; i++) n.quad([0.8 + i * 1.7, 0.004, aisle + 0.07], [1.7 + i * 1.7, 0.004, aisle + 0.07], [1.7 + i * 1.7, 0.004, aisle - 0.07], [0.8 + i * 1.7, 0.004, aisle - 0.07], mat(0xf0eee8));
  const cars = Object.entries(o.fleet).flatMap(([m, k]) => Array.from({ length: Math.min(k, 6) }, () => m)).sort(() => s.r() - 0.5);
  // show each model at least once
  const kinds = Object.keys(o.fleet).filter((m) => o.fleet[m] > 0);
  cars.sort((a, c) => Number(kinds.indexOf(c) >= 0 && cars.indexOf(c) === cars.lastIndexOf(c)) - Number(cars.indexOf(a) === cars.lastIndexOf(a)));
  const cols = (m: string) => (m === 'exec' ? [0x1f2226, o.brand] : m === 'robo' ? [0xf2f4f4, o.brand] : m === 'used' ? [shade(o.brand, 0.92), 0xf6f3ea] : [o.brand, 0xf6f3ea]);
  const home = Math.min(bays, Math.max(1, Math.round(Math.min(total, 9) * (1 - o.util * 0.55))));
  for (let i = 0; i < Math.min(home, cars.length); i++) s.prop(BODY[cars[i]] ?? 'cab', bx + bw * (i + 0.5), 3.1, i % 3 === 2 ? Math.PI : 0, cols(cars[i]));
  for (let i = 0; i < bays; i++) {
    b.box(bx + bw * i + 0.5, 0, 0.62, bx + bw * i + 2.05, 0.12, 0.8, mat(0xf3c53c, { pat: PAT.HAZARD, c2: 0x2b2e33, cw: 0.3, ch: 0.3 }));
    if (kinds.some((k) => k === 'ev' || k === 'robo') && i % 2 === 0) {
      const x = bx + bw * i + 0.22;
      b.box(x - 0.14, 0, 0.1, x + 0.14, 1.35, 0.32, mat(0xf2f4f4));
      n.box(x - 0.09, 0.95, 0.32, x + 0.09, 1.2, 0.326, mat(0x63d69a, { em: 0.9 }));
      b.beam([x + 0.12, 0.8, 0.3], [x + 0.3, 0.35, 0.7], 0.035, mat(0x26282b)).beam([x + 0.3, 0.35, 0.7], [x + 0.5, 0.6, 1.2], 0.035, mat(0x26282b));
    }
  }
  // the lift, with a car in the air
  const lx = W - 2.35;
  const lz = 3.2;
  for (const k of [-1, 1]) {
    b.box(lx + k * 1.3 - 0.13, 0, lz - 0.2, lx + k * 1.3 + 0.13, 2.9, lz + 0.2, mat(0xd8412f));
    b.box(lx + k * 1.3 - 0.3, 0, lz - 0.4, lx + k * 1.3 + 0.3, 0.05, lz + 0.4, mat(0x4a5056));
    for (const z of [-0.8, 0.8]) b.beam([lx + k * 1.2, 1.62, lz], [lx + k * 0.55, 1.62, lz + z], 0.09, mat(0x4a5056));
  }
  s.prop(BODY[cars[home] ?? cars[0] ?? 'used'] ?? 'cab', lx, lz, 0, cols(cars[home] ?? cars[0] ?? 'used'), { y: 1.62 });
  s.figure(lx - 0.35, lz + 0.35, Math.PI, { role: 'work', brand: 0x33587c, pose: 4, scale: 1 });
  // tool wall
  s.on('R', W - 2.35, 1.25, () => {
    b.box(-1.5, 0, 0, 1.5, 1.15, 0.04, mat(0x3f464c));
    for (let i = 0; i < 13; i++) {
      const x = -1.35 + i * 0.22;
      const h = 0.25 + s.r() * 0.45;
      b.box(x, 0.85 - h, 0.04, x + 0.05, 0.95, 0.07, mat(s.pick([0xd9dddf, 0xd8412f, 0xf3c53c])));
      b.box(x - 0.03, 0.82 - h, 0.04, x + 0.08, 0.92 - h, 0.08, mat(0xaeb5b9));
    }
  });
  s.cabinet(W - 3.3, 0.4, 0, 1.0, 1.05, 0.55, 0xd8412f, 5, 0xd9dddf);
  s.cabinet(W - 1.2, 0.4, 0, 1.5, 0.92, 0.6, 0x4a5056, 3, 0xd9dddf);
  for (const [x, z, k] of [[W - 0.6, 1.5, 4], [W - 0.62, 2.25, 3], [bx + bw * 4 + 0.75, 0.55, 5]]) for (let i = 0; i < k; i++) b.lathe(x, z, [[0.16, i * 0.21], [0.33, i * 0.21], [0.35, i * 0.21 + 0.1], [0.33, i * 0.21 + 0.2], [0.16, i * 0.21 + 0.2], [0.16, i * 0.21]], 14, mat(0x26282b));
  for (const [x, z, c] of [[W - 0.5, 4.3, 0x2f5f8f], [W - 0.95, 4.75, 0xd8412f]]) b.lathe(x, z, [[0.26, 0], [0.27, 0.28], [0.26, 0.3], [0.27, 0.58], [0.26, 0.6], [0.26, 0.86]], 14, mat(c)).disc(x, 0.86, z, 0.26, 14, mat(shade(c, 0.75)));
  s.sign('R', bx + bw * 2, 2.05, 1.7, o.brand, o.ink);
  // dispatcher
  const ox = W - 4.4;
  const oz = D - 3.1;
  b.box(ox, 0, oz, W - 0.25, 0.09, D - 0.35, mat(0x6b7278));
  n.quad([ox, 0.095, D - 0.35], [W - 0.25, 0.095, D - 0.35], [W - 0.25, 0.095, oz], [ox, 0.095, oz], mat(0x8c7257, { pat: PAT.PLANKS, c2: 0x7c6449, cw: 1.2, ch: 0.2 }));
  const f = mat(0x4a5056);
  b.box(ox, 0.09, oz, W - 0.25, 1.05, oz + 0.08, mat(0xe9ecec)).box(ox, 0.09, oz, ox + 0.08, 1.05, D - 1.45, mat(0xe9ecec));
  for (const [x, z] of [[ox, oz], [W - 0.33, oz], [ox, D - 1.5], [(ox + W) / 2, oz]]) b.box(x, 0.09, z, x + 0.08, 2.35, z + 0.08, f);
  b.box(ox, 2.3, oz, W - 0.25, 2.4, oz + 0.08, f).box(ox, 2.3, oz, ox + 0.08, 2.4, D - 1.42, f);
  s.g.box(ox + 0.08, 1.05, oz + 0.03, W - 0.33, 2.3, oz + 0.05, mat(0xd6eef2, { em: 0.2 })).box(ox + 0.03, 1.05, oz + 0.08, ox + 0.05, 2.3, D - 1.5, mat(0xd6eef2, { em: 0.2 }));
  s.desk(ox + 1.75, oz + 0.95, Math.PI, 2.2, 0.75, 0xd9b27c, 0x4a5056, { screens: 3 });
  s.chair(ox + 1.75, oz + 1.62, Math.PI, 'office', 0x2f343a, 0x26282b);
  s.figure(ox + 1.75, oz + 1.62, Math.PI, { role: 'desk', pose: 3 });
  s.plant(W - 0.65, D - 0.75, 0.9, 'snake', o.brand);
  // drivers between two rides
  s.table(ox - 1.0, D - 1.05, 0.45, 0xd9b27c, 0x4a5056, 'round');
  for (const a of [0.6, 2.7, 4.7]) {
    const X = ox - 1.0 + Math.sin(a) * 0.75;
    const Z = D - 1.05 + Math.cos(a) * 0.75;
    s.chair(X, Z, a + Math.PI, 'shell', o.brand, 0x8b9196);
    if (a < 4) s.figure(X, Z, a + Math.PI, { pose: 1, outfit: 0 });
  }
  s.mug(ox - 0.9, 0.74, D - 1.0).mug(ox - 1.15, 0.74, D - 1.15, o.brand);
  s.b.at(0.5, 0, D - 1.0, HALF, () => {
    b.box(-0.42, 0, -0.32, 0.42, 1.8, 0.32, mat(0xb8332f));
    n.push().translate(0.5, 0, D - 1.0).rotY(HALF);
    n.box(-0.32, 0.75, 0.32, 0.14, 1.65, 0.326, mat(0xfff0d0, { em: 0.8 }));
    n.pop();
  });
  for (const x of [3.4, 8.2]) s.pendant(x, aisle + 1.2, 3.5, 0x4a5056, 'dome');
  // one car comes in, takes a driver and backs out
  if (cars.length > 1) {
    const m = cars[cars.length - 1];
    const loop: Stop[] = [{ x: -2.6, z: aisle, go: 0, yaw: HALF }, { x: 3.4, z: aisle, go: 3.2, stay: 5, yaw: HALF }, { x: -2.6, z: aisle, go: 3.6, stay: 5, yaw: HALF }];
    s.prop(BODY[m] ?? 'cab', 0, aisle, HALF, cols(m), { loop });
    s.figure(0, 0, 0, { loop: [{ x: 6.8, z: aisle + 1.1, go: 0, stay: 4, yaw: -HALF, item: 1 }, { x: 4, z: aisle + 1.35, go: 2.2, stay: 2, yaw: Math.PI, item: 1 }, { x: 7.6, z: aisle + 1.6, go: 3, stay: 5.6, yaw: 0, pose: 7 }], at: 0 });
  }
  s.figure(4.1, 6.15, Math.PI, { role: 'work', brand: 0x33587c, pose: 2 });
  s.b.cyl(4.55, 6.3, 0.15, 0, 0.3, 10, mat(0x2f5f8f), mat(0xbfe3ee));
  return s;
}
