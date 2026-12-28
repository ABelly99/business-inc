/** Two big halls: the bank and the stock exchange. */
import { mat, PAT } from '../gfx/mesh';
import { HALF, Room, type Stop } from './kit';

export function bank(seed: number, brand: number, busy = 0.5): Room {
  const s = new Room(seed);
  const W = 11.2;
  const D = 8.6;
  s.size(W, D, 4.6);
  s.night = 0.35;
  s.floor(mat(0xefe8da, { pat: PAT.TILES, c2: 0xb9a78c, cw: 0.95, ch: 0.95, fx: 0.8 }));
  const wall = mat(0xe4d8bf, { pat: PAT.STONE, cw: 1.1, ch: 0.52 });
  s.wall('L', { m: wall, base: mat(0x3f5a4e, { pat: PAT.TILES, c2: 0x3f5a4e, cw: 0.9, ch: 1.1, fx: 0 }), baseH: 1.1, trim: 0xb98d45, holes: [{ u: 0.8, y: 1.35, w: 1.7, h: 2.7, frame: 0xb98d45, cols: 2, rows: 3 }, { u: 3.2, y: 1.35, w: 1.7, h: 2.7, frame: 0xb98d45, cols: 2, rows: 3 }, { u: D - 2.4, y: 0, w: 1.6, h: 2.8, kind: 'door', frame: 0xb98d45, view: 'city' }] });
  s.wall('R', { m: wall, base: mat(0x3f5a4e, { pat: PAT.TILES, c2: 0x3f5a4e, cw: 0.9, ch: 1.1, fx: 0 }), baseH: 1.1, trim: 0xb98d45 });
  const { b, n } = s;
  // vault
  s.on('R', W - 1.9, 1.75, () => {
    b.push().rotX(HALF);
    b.cyl(0, 0, 1.42, 0, 0.14, 36, mat(0x8b8f90), mat(0x9ca1a2));
    b.cyl(0, 0, 1.18, 0.14, 0.42, 36, mat(0xa7adaf), mat(0xc4cacb));
    b.cyl(0, 0, 0.92, 0.42, 0.47, 36, mat(0x8b8f90), mat(0xb4babb));
    for (let i = 0; i < 12; i++) b.cyl(Math.cos((i / 12) * 6.283) * 1.05, Math.sin((i / 12) * 6.283) * 1.05, 0.05, 0.42, 0.48, 8, mat(0xb98d45));
    for (let i = 0; i < 5; i++) b.beam([0, 0.56, 0], [Math.cos((i / 5) * 6.283) * 0.55, 0.56, Math.sin((i / 5) * 6.283) * 0.55], 0.06, mat(0xd2a54b));
    b.lathe(0, 0, [[0.5, 0.52], [0.56, 0.55], [0.5, 0.6], [0.46, 0.56], [0.5, 0.52]], 26, mat(0xd2a54b)).cyl(0, 0, 0.13, 0.47, 0.66, 14, mat(0xd2a54b));
    b.pop();
  });
  // tellers
  const x1 = W - 3.7;
  s.counter(1.0, 1.75, x1, 2.4, 1.12, mat(0x5b3826, { pat: PAT.TILES, c2: 0x66412d, cw: 0.72, ch: 1.0, fx: 0.4 }), 0xf4efe6);
  const N = 3;
  const w = (x1 - 1.0) / N;
  for (let i = 0; i <= N; i++) b.box(1.0 + i * w - 0.04, 1.12, 2.02, 1.0 + i * w + 0.04, 2.1, 2.12, mat(0xb98d45));
  b.box(0.96, 2.1, 2.0, x1 + 0.04, 2.2, 2.14, mat(0xb98d45));
  s.g.box(1.04, 1.42, 2.06, x1 - 0.04, 2.1, 2.08, mat(0xe5f3f5, { em: 0.25 }));
  for (let i = 0; i < N; i++) {
    const x = 1.0 + (i + 0.5) * w;
    s.monitor(x + 0.45, 1.12, 1.9, Math.PI, 0.36);
    s.figure(x, 1.32, 0, { role: 'suit', pose: i === 1 ? 2 : 6 });
    if (i < Math.ceil(busy * 3)) s.figure(x, 2.95, Math.PI, { pose: i === 0 ? 7 : 0, item: i === 2 ? 3 : 0 });
    s.pendant(x, 2.05, 2.75, 0xb98d45, 'globe');
  }
  s.on('R', (1.0 + x1) / 2, 2.55, () => {
    b.box(-2.1, 0, 0, 2.1, 0.62, 0.06, mat(0x2f4a3f)).box(-2.16, -0.06, 0, 2.16, 0, 0.09, mat(0xb98d45)).box(-2.16, 0.62, 0, 2.16, 0.68, 0.09, mat(0xb98d45));
    for (let i = 0; i < 4; i++) { b.box(-1.8 + i * 1.0, 0.36, 0.06, -1.3 + i * 1.0, 0.44, 0.066, mat(0xe8d9b0)); b.box(-1.8 + i * 1.0, 0.14, 0.06, -1.1 + i * 1.0, 0.27, 0.066, mat(0xf2c46d, { em: 0.5 })); }
  });
  for (const x of [0.6, x1 + 0.45]) s.column(x, 0.55, 0.24, 0xf1e8d6, 0xb98d45);
  // brass posts
  for (let i = 0; i < 4; i++) {
    const x = 2.0 + i * 1.3;
    b.cyl(x, 4.1, 0.13, 0, 0.03, 12, mat(0xb98d45)).cyl(x, 4.1, 0.025, 0.03, 0.95, 6, mat(0xb98d45), null).blob(x, 0.98, 4.1, 0.045, 0.045, 0.045, 8, 5, mat(0xd2a54b));
    if (i) for (let k = 0; k < 6; k++) { const t = k / 6; const u = (k + 1) / 6; const y = (q: number) => 0.9 - Math.sin(q * Math.PI) * 0.22; b.beam([x - 1.3 + t * 1.3, y(t), 4.1], [x - 1.3 + u * 1.3, y(u), 4.1], 0.04, mat(0x8f2f3a)); }
  }
  // the adviser's desk, where loans are born
  s.rug(8.0, 5.7, 3.8, 3.2, 0x3f5a4e, 0xb98d45);
  s.desk(8.0, 5.3, 0, 2.0, 0.85, 0x6b4530, 0x3c2620, { screens: 1, lamp: 0xb98d45, drawers: true });
  s.chair(8.0, 4.5, 0, 'office', 0x2a1c18, 0xb98d45);
  s.figure(8.0, 4.52, 0, { role: 'suit', pose: 1, item: 0 });
  s.chair(7.5, 6.35, Math.PI, 'velvet', brand).chair(8.6, 6.35, Math.PI, 'velvet', brand);
  s.figure(7.5, 6.35, Math.PI, { role: 'suit', pose: 1, item: 0 });
  s.plant(W - 0.6, 7.7, 1.5, 'palm', 0xb98d45).plant(0.6, 5.5, 1.3, 'fig', 0xb98d45);
  s.bench(0.55, 3.4, HALF, 2.2, 0x3f5a4e, 0x5b3826, 0.95);
  if (busy > 0.4) s.figure(0.62, 3.0, HALF, { pose: 3 });
  s.chandelier(4.6, 5.2, 3.2, 0.9);
  const dz = D - 1.6;
  const loop: Stop[] = [{ x: -0.8, z: dz, go: 0, item: 3 }, { x: 1.4, z: dz, go: 2.4, item: 3 }, { x: 3.4, z: 5.0, go: 3, stay: 5, yaw: Math.PI, item: 3 }, { x: 6.1, z: 4.4, go: 3 }, { x: 6.1, z: 3.0, go: 1.5, stay: 7, yaw: Math.PI }, { x: 6.3, z: 5.2, go: 2.4 }, { x: 1.4, z: dz + 0.3, go: 5 }, { x: -0.8, z: dz, go: 2.2, stay: 4 }];
  s.figure(0, 0, 0, { loop }).at = 0;
  s.figure(0, 0, 0, { loop, at: 17 });
  s.figure(W - 0.55, 3.5, -HALF, { role: 'suit', pose: 0 });
  n.box(0, 0.004, dz - 0.6, 3, 0.014, dz + 0.6, mat(0x3f5a4e));
  return s;
}

/** The floor of the exchange. The mood moves the people and the colours on the boards. */
export function exchange(seed: number, mood: number): Room {
  const s = new Room(seed);
  const W = 12.5;
  const D = 9.6;
  s.size(W, D, 4.7);
  s.night = 0.4;
  s.floor(mat(0x5f7183, { pat: PAT.TILES, c2: 0x566779, cw: 1.0, ch: 1.0, fx: 1 }), 0x2a343f);
  const wall = mat(0x3a4c5e);
  s.wall('L', { m: wall, trim: 0x2a3846, holes: [] });
  s.wall('R', { m: wall, trim: 0x2a3846, holes: [{ u: W - 1.7, y: 0, w: 1.2, h: 2.3, kind: 'door', frame: 0x59626a, view: 'hall' }] });
  const { b, n } = s;
  const up = mood >= 0;
  const good = 0x63d69a;
  const bad = 0xff7a6b;
  // flags and boards
  for (let i = 0; i < 3; i++) s.graph('R', 2.0 + i * 3.05, 1.65, 2.5, 1.5, (i === 1 ? !up : up) ? good : bad, i === 1 ? !up : up);
  for (let i = 0; i < 2; i++) s.graph('L', 2.6 + i * 3.4, 1.65, 2.7, 1.5, up ? good : bad, up);
  // ticker band round the hall, scrolls in tick()
  const band = (side: 'L' | 'R', len: number) => s.on(side, len / 2, 3.55, () => { b.box(-len / 2, 0, 0, len / 2, 0.46, 0.06, mat(0x10161d)); });
  // prices run along the walls
  n.quad([0, 3.62, 0.07], [W, 3.62, 0.07], [W, 3.95, 0.07], [0, 3.95, 0.07], mat(0x10161d, { pat: PAT.SCREEN, c2: up ? good : bad, cw: 0.9, ch: 0.33, em: 0.75, seed: 5 }));
  n.quad([0.07, 3.62, D], [0.07, 3.62, 0], [0.07, 3.95, 0], [0.07, 3.95, D], mat(0x10161d, { pat: PAT.SCREEN, c2: 0xf2c46d, cw: 0.9, ch: 0.33, em: 0.75, seed: 9 }));
  band('R', W);
  band('L', D);
  // round trading posts
  const post = (x: number, z: number, k: number) => {
    const R = 0.95;
    b.lathe(x, z, [[R, 0], [R, 0.95], [R + 0.12, 0.98], [R + 0.12, 1.04], [0, 1.05]], 22, mat(0x59626a));
    b.lathe(x, z, [[R + 0.005, 0.3], [R + 0.005, 0.75]], 22, mat(k % 2 ? 0x2f5f8f : 0x3f6f62));
    b.cyl(x, z, 0.09, 1.05, 2.35, 8, mat(0x8b9196));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + k;
      s.monitor(x + Math.sin(a) * 0.62, 1.05, z + Math.cos(a) * 0.62, a, 0.5, 0x0f1820, s.r() < 0.5 + mood * 0.4 ? good : bad);
    }
    n.lathe(x, z, [[0.62, 2.3], [0.62, 2.62]], 22, mat(0x16202b, { pat: PAT.SCREEN, c2: k % 2 ? 0xf2c46d : good, cw: 0.5, ch: 0.11, em: 0.6, seed: k * 7 })).disc(x, 2.62, z, 0.62, 22, mat(0x2f3a45));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4 + k;
      const loud = s.r() < Math.abs(mood) * 0.5 + 0.2;
      s.figure(x + Math.sin(a) * 1.55, z + Math.cos(a) * 1.55, a + Math.PI + (loud ? 0.6 : 0), { role: s.r() < 0.6 ? 'suit' : 'desk', outfit: 2, pose: loud ? 4 : s.pick([2, 6, 7]), item: 0, ...(s.r() < 0.4 ? { cols: [0xe8b996, 0x46301f, s.pick([0x2f5f8f, 0xb8452f, 0x3f6f62]), 0x2f3b4c, 0x26221f] } : {}) });
    }
  };
  post(3.0, 4.0, 0);
  post(7.4, 4.3, 1);
  post(4.7, 7.6, 2);
  // the balcony with the bell
  b.box(W - 3.2, 0, D - 2.6, W - 0.2, 0.9, D - 0.2, mat(0x4a3428), { top: mat(0x6b4530) });
  for (let i = 0; i < 9; i++) b.box(W - 3.2 + i * 0.37, 0.9, D - 2.62, W - 3.15 + i * 0.37, 1.65, D - 2.57, mat(0xb98d45));
  b.box(W - 3.25, 1.65, D - 2.66, W - 0.2, 1.73, D - 2.53, mat(0x6b4530));
  b.at(W - 2.5, 0.9, D - 1.2, 0, () => {
    b.beam([-0.4, 0, 0], [-0.4, 1.5, 0], 0.08, mat(0x4a3428)).beam([0.4, 0, 0], [0.4, 1.5, 0], 0.08, mat(0x4a3428)).beam([-0.45, 1.5, 0], [0.45, 1.5, 0], 0.09, mat(0x4a3428));
    b.lathe(0, 0, [[0.34, 0.72], [0.3, 0.78], [0.24, 1.05], [0.12, 1.26], [0, 1.3]], 16, mat(0xd2a54b)).blob(0, 0.72, 0, 0.06, 0.06, 0.06, 8, 5, mat(0x8a6428));
  });
  s.figure(W - 1.4, D - 1.4, Math.PI, { role: 'suit', pose: 6, y: 0.9 });
  s.people[s.people.length - 1].y = 0.9;
  const loop: Stop[] = [{ x: W - 1.1, z: -0.6, go: 0, item: 4 }, { x: W - 1.1, z: 1.4, go: 1.8, item: 4 }, { x: 5.2, z: 2.3, go: 4.6, stay: 2, yaw: 0, item: 4 }, { x: 5.2, z: 5.6, go: 2.6, item: 4 }, { x: 7.6, z: 6.7, go: 2.2, stay: 3, yaw: Math.PI, item: 4 }, { x: 9.7, z: 5.6, go: 2, item: 4 }, { x: 9.9, z: 2.0, go: 3, item: 4 }, { x: W - 1.1, z: -0.6, go: 2.6, stay: 3, item: 4 }];
  for (let i = 0; i < 3; i++) s.figure(0, 0, 0, { role: 'suit', loop, at: i * 8 });
  // order slips on the floor, as there have always been
  for (let i = 0; i < 46; i++) {
    n.push().translate(1 + s.r() * (W - 2.4), 0.006, 2.2 + s.r() * (D - 3)).rotY(s.r() * 6);
    n.quad([-0.075, 0, 0.05], [0.075, 0, 0.05], [0.075, 0, -0.05], [-0.075, 0, -0.05], mat(s.pick([0xf4efe2, 0xf4efe2, 0xf2dfa8, 0xcfe0ea])));
    n.pop();
  }
  return s;
}
