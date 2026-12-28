/** Head office: one set per floor, better furnished with every extension. Also the meeting room of the investment bank. */
import { mat, mixColor, PAT, shade } from '../gfx/mesh';
import { HALF, type Hole, Room, type Stop } from './kit';

export interface OfficeLook {
  /** lobby, finance, people, marketing, lab, ops, exec, deals */
  floor: string;
  /** 0 = empty floor to let, 1..3 */
  level: number;
  kind: string;
  brand: number;
  ink: number;
  seed: number;
  /** is the chief of this floor in? */
  boss?: number;
  high?: boolean;
}
const TINT: Record<string, [wall: number, floor: number]> = {
  lobby: [0xe9e4da, 0xc9ab84], finance: [0xd3e0dc, 0x8b9a9c], people: [0xf2dfc9, 0xc9a274], marketing: [0xf3d9d2, 0xd8d2c8], lab: [0xe8eeee, 0xd5dbdc], ops: [0xd9dfe8, 0x9aa3ab], exec: [0x4e3a30, 0x6d4a34], deals: [0x2f4a44, 0x5a4032],
};
export function office(o: OfficeLook): Room {
  const s = new Room(o.seed);
  const L = o.level;
  const W = 9.4;
  const D = 7.2;
  s.size(W, D, 3.3);
  const rich = o.floor === 'exec' || o.floor === 'deals';
  s.night = o.floor === 'exec' ? 0.45 : o.floor === 'deals' ? 0.75 : 0;
  const [wc, fc] = TINT[o.floor] ?? TINT.lobby;
  const wood = rich || o.floor === 'lobby' || o.floor === 'people';
  s.floor(L === 0 ? mat(0xb9b6ae, { pat: PAT.PAVEMENT, cw: 2, ch: 2 }) : wood ? mat(fc, { pat: rich ? PAT.HERRINGBONE : PAT.PLANKS, c2: shade(fc, 0.86), cw: rich ? 0.6 : 1.3, ch: rich ? 0.6 : 0.2 }) : mat(fc, { pat: PAT.TILES, c2: shade(fc, 0.94), cw: 0.8, ch: 0.8, fx: 1 }));
  const fr = rich ? 0x2e2520 : 0x59626a;
  const win: Hole[] = [{ u: 0.5, y: rich ? 0.12 : 0.75, w: D - 1.0, h: rich ? 2.9 : 2.1, frame: fr, cols: 5, rows: 1, view: 'city' }];
  s.wall('L', { m: mat(L ? wc : 0xc9c4ba), trim: rich ? 0x2e2520 : shade(wc, 0.75), holes: win });
  s.wall('R', { m: mat(L ? wc : 0xc9c4ba), base: rich && L ? mat(shade(fc, 0.72), { pat: PAT.TILES, c2: shade(fc, 0.72), cw: 0.8, ch: 1.1, fx: 0 }) : undefined, trim: rich ? 0xb98d45 : shade(wc, 0.75), holes: [{ u: W - 1.35, y: 0, w: 0.95, h: 2.2, kind: 'door', frame: fr, view: L ? 'hall' : 'dark' }] });
  const { b, n } = s;
  if (L === 0) {
    // an empty floor waits for an idea
    s.box3(W * 0.62, 1.0, 1, 0.7, 0.8, 0xc49a68).box3(W * 0.62 + 0.1, 1.05, 0.7, 0.5, 0.6, 0xd0a976, 0.25, 0.7);
    b.beam([2, 0, 2.6], [2.4, 1.8, 2.2], 0.05, mat(0xe0b23c)).beam([2.5, 0, 2.9], [2.7, 1.8, 2.4], 0.05, mat(0xe0b23c));
    for (let i = 0; i < 5; i++) b.beam([2.06 + i * 0.075, 0.3 + i * 0.32, 2.55 - i * 0.07], [2.54 + i * 0.03, 0.3 + i * 0.32, 2.82 - i * 0.08], 0.03, mat(0xe0b23c));
    n.box(3.4, 0, 3.2, 6.4, 0.012, 5.6, mat(0xe7eef0));
    b.cyl(4.2, 4.1, 0.14, 0, 0.28, 10, mat(0xd9dddf), mat(o.brand)).cyl(4.6, 4.4, 0.14, 0, 0.28, 10, mat(0xd9dddf), mat(0xf4efe2));
    s.sign('R', 3.4, 1.4, 0.8, 0xb9b6ae, 0x9d998f);
    return s;
  }
  const seat = (x: number, z: number, yaw: number, pose = 3, role: 'desk' | 'suit' = 'desk') => s.figure(x, z, yaw, { role, pose, item: 0 });
  /** A desk with somebody behind it who looks to the front. */
  const place = (x: number, z: number, rot: number, screens: number, on = true, w = 1.45, c = 0xe3cfae) => {
    s.desk(x, z, rot, w, 0.72, L >= 3 ? 0x8a6242 : c, 0x59626a, { screens, lap: !screens, lamp: L >= 2 && s.r() < 0.4 ? 0xb98d45 : undefined, drawers: true });
    const px = x - Math.sin(rot) * 0.66;
    const pz = z - Math.cos(rot) * 0.66;
    s.chair(px, pz, rot, 'office', L >= 2 ? o.brand : 0x3b4046, 0x26282b);
    if (on) seat(px, pz, rot);
  };
  const walker = (pts: [number, number, number?, number?][], item = 4, role: 'desk' | 'suit' = 'desk', at = 0) => {
    const loop: Stop[] = pts.map(([x, z, stay, yaw], i) => {
      const [px, pz] = pts[(i + pts.length - 1) % pts.length];
      return { x, z, go: Math.max(0.6, Math.hypot(x - px, z - pz) / 0.95), stay: stay ?? 0, yaw, item, pose: stay && stay > 3 ? 7 : 0 };
    });
    s.figure(0, 0, 0, { role, loop, at });
  };
  const doorX = W - 0.88;
  switch (o.floor) {
    case 'finance':
      place(2.1, 2.5, 0, 2);
      place(4.1, 2.5, 0, 2);
      place(2.1, 4.9, 0, 2, L >= 2);
      place(4.1, 4.9, 0, 2, L >= 2);
      if (L >= 3) place(6.2, 4.9, 0, 3);
      s.graph('R', 3.1, 1.35, 1.9, 1.05, 0x63d69a);
      if (L >= 2) s.graph('R', 5.35, 1.35, 1.5, 1.05, 0xf2c46d, false);
      // the safe
      s.both(W - 1.0, 0, 5.6, 0, (q) => {
        q.box(-0.55, 0.08, -0.45, 0.55, 1.4, 0.45, mat(0x6d787f), { top: mat(0x87929a) });
        q.box(-0.46, 0.18, 0.45, 0.46, 1.3, 0.5, mat(0x7f8a92));
        q.push().translate(0.1, 0.75, 0.5).rotX(HALF);
        q.cyl(0, 0, 0.17, 0, 0.07, 16, mat(0xc79a45)).cyl(0, 0, 0.05, 0.07, 0.11, 10, mat(0x3a4046));
        q.pop();
        q.box(-0.36, 0.55, 0.5, -0.3, 0.95, 0.56, mat(0xc79a45));
      });
      s.bookcase('R', 7.0, 1.0, 2.0, 0x8a9a98, [0x3f6f62, 0x2f5f8f, 0xb8452f, 0xe7dcc3]);
      walker([[doorX, 0.8, 1], [doorX, 3.7], [5.2, 3.75, 4, Math.PI], [3.1, 3.75, 3, Math.PI], [5.2, 3.75], [doorX, 3.7]]);
      break;
    case 'people':
      s.longTable(1.9, 3.0, 3.9, 3.9, 0xd9b27c, 0x59626a);
      s.chair(2.5, 2.55, 0, 'shell', o.brand).chair(3.3, 2.55, 0, 'shell', o.brand).chair(2.9, 4.4, Math.PI, 'shell', 0xd98b6a);
      seat(2.5, 2.55, 0, 1);
      seat(3.3, 2.55, 0, 1);
      seat(2.9, 4.4, Math.PI, 1, 'suit');
      b.box(2.35, 0.75, 3.25, 2.6, 0.76, 3.55, mat(0xffffff)).box(3.15, 0.75, 3.2, 3.4, 0.76, 3.5, mat(0xffffff));
      s.mug(3.6, 0.75, 3.3).mug(2.9, 0.75, 3.7);
      s.bench(5.7, 0.45, 0, 2.1, 0xe08f5a, 0xb98654, 0.95);
      for (let i = 0; i < (L >= 2 ? 3 : 2); i++) s.figure(5.05 + i * 0.66, 0.5, 0, { role: i ? 'desk' : 'suit', pose: 1, item: 0 });
      s.picture('R', 2.5, 1.35, 1.1, 1.2, 0xffffff, o.brand, 0xf2c46d, 1).picture('R', 4.1, 1.45, 0.8, 0.95, 0xffffff, 0xd98b6a, 0xffffff, 0);
      place(7.6, 4.8, -HALF, 1);
      if (L >= 2) { s.sofa(0.75, 5.2, HALF, 1.7, 0x6b8f86).roundRug(1.6, 5.2, 0.95, 0xf3e3cd, 0xd98b6a).table(1.7, 5.2, 0.32, 0xd9b27c, 0x59626a, 'round', 0.42); s.figure(0.85, 5.45, HALF, { role: 'desk', pose: 1, item: 0 }); }
      if (L >= 3) s.on('R', 6.0, 1.7, () => { for (let i = 0; i < 12; i++) b.box(-0.9 + (i % 6) * 0.32, Math.floor(i / 6) * 0.42, 0, -0.65 + (i % 6) * 0.32, 0.32 + Math.floor(i / 6) * 0.42, 0.03, mat(s.pick([0xf4efe2, 0xe59aa8, 0x8fc3a2, 0x8fb8d6]))); });
      s.plant(0.45, 0.6, 1.4, 'fig').plant(W - 0.5, 2.6, 1.0, 'fern');
      break;
    case 'marketing':
      // the big idea on an easel, a wall of notes, a small photo set
      s.on('R', 3.0, 0.75, () => {
        b.box(-1.5, 0, 0, 1.5, 1.75, 0.05, mat(0xf4efe2));
        for (let i = 0; i < 26; i++) {
          const x = -1.35 + (i % 9) * 0.31 + s.r() * 0.05;
          const y = 0.12 + Math.floor(i / 9) * 0.53 + s.r() * 0.1;
          b.box(x, y, 0.05, x + 0.22, y + 0.22, 0.056, mat(s.pick([0xf7d560, 0xf39ab0, 0x8fd0c0, 0x9ec7ee, 0xf7a860])));
        }
      });
      s.screen('R', 5.9, 1.05, 1.7, 1.15, 0x16202b, 0xffffff, PAT.LED);
      place(2.0, 2.8, 0, 1);
      place(3.9, 2.8, 0, 1);
      s.longTable(2.2, 4.6, 5.0, 5.6, 0xffffff, o.brand, 0.95);
      for (let i = 0; i < 9; i++) b.box(2.4 + (i % 5) * 0.5, 0.95, 4.75 + Math.floor(i / 5) * 0.42, 2.75 + (i % 5) * 0.5, 0.96 + s.r() * 0.02, 5.05 + Math.floor(i / 5) * 0.42, mat(s.pick([o.brand, 0xf7d560, 0x8fd0c0, 0xf4efe2, 0xe59aa8, 0x33475b])));
      s.figure(3.0, 6.0, Math.PI, { role: 'desk', pose: 2 });
      s.figure(4.2, 6.0, Math.PI, { role: 'desk', pose: 6 });
      if (L >= 2) s.figure(3.6, 4.25, 0, { role: 'desk', pose: 2 });
      // photo corner: a product, a lamp, a patient photographer
      n.box(W - 2.6, 0.004, 2.7, W - 0.5, 0.012, 4.7, mat(0xffffff));
      b.box(W - 2.6, 0, 2.62, W - 0.5, 2.2, 2.68, mat(0xfdfcf8));
      b.box(W - 1.85, 0.01, 3.3, W - 1.25, 0.6, 3.9, mat(shade(o.brand, 1.2)));
      b.cyl(W - 1.55, 3.6, 0.09, 0.6, 0.82, 12, mat(0xffffff), mat(0x4a2f20), 0.12);
      for (const a of [0.5, 2.6, 4.7]) b.beam([W - 1.6, 1.25, 5.3], [W - 1.6 + Math.cos(a) * 0.35, 0, 5.3 + Math.sin(a) * 0.35], 0.035, mat(0x26282b));
      b.box(W - 1.72, 1.25, 5.15, W - 1.48, 1.47, 5.45, mat(0x26282b)).box(W - 1.67, 1.29, 5.05, W - 1.53, 1.43, 5.15, mat(0x3a4046));
      b.beam([W - 0.6, 0, 4.9], [W - 0.6, 1.9, 4.9], 0.04, mat(0x26282b));
      n.box(W - 0.95, 1.75, 4.7, W - 0.35, 2.15, 4.78, mat(0xfff6df, { em: 1 }));
      s.figure(W - 1.6, 5.78, Math.PI, { role: 'desk', pose: 2 });
      break;
    case 'lab': {
      s.counter(0.9, 0.05, 6.8, 0.7, 0.92, mat(0xf4f6f6), 0x3a4046);
      s.shelf('R', 2.4, 1.6, 2.4, 0xd5dbdc, [0x8fd0c0, 0xf7d560, 0xe59aa8, 0x9ec7ee, 0xffffff], 0.32, 'jars').shelf('R', 5.4, 1.6, 2.2, 0xd5dbdc, [o.brand, 0xf4efe2, 0xc8773d], 0.32, 'mix');
      for (let i = 0; i < 6; i++) {
        const x = 1.3 + i * 0.5;
        b.lathe(x, 0.35, [[0.1, 0.92], [0.1, 0.95], [0.03, 1.12], [0.03, 1.24]], 10, mat(0xdcecef)).lathe(x, 0.35, [[0.085, 0.93], [0.055, 1.02], [0, 1.03]], 10, mat(s.pick([0x63d69a, 0xf39ab0, 0xf7d560, 0x7ab8f0, 0xc8773d])));
      }
      s.monitor(5.2, 0.92, 0.35, 0, 0.6);
      s.counter(2.4, 3.2, 5.8, 4.3, 0.95, mat(0xf4f6f6), 0xffffff);
      // what is being tested depends on the business
      if (o.kind === 'coffee') {
        for (let i = 0; i < 7; i++) b.cyl(2.75 + i * 0.44, 3.75 + (i % 2) * 0.2, 0.05, 0.95, 1.05, 9, mat(0xffffff), mat(shade(0x6b3f2a, 0.8 + i * 0.12)), 0.065);
        b.box(4.9, 0.95, 3.4, 5.5, 1.4, 3.9, mat(0xc9cfd3)).box(4.88, 0.95, 3.38, 4.93, 1.42, 3.92, mat(o.brand));
      } else if (o.kind === 'hotel') {
        b.box(2.7, 0.95, 3.4, 4.0, 1.15, 4.1, mat(0xf7f4ec)).box(2.7, 1.15, 3.42, 3.1, 1.24, 4.08, mat(0xffffff)).box(3.3, 1.15, 3.4, 4.0, 1.19, 4.1, mat(o.brand));
        for (let i = 0; i < 4; i++) b.box(4.4 + i * 0.3, 0.95, 3.5, 4.62 + i * 0.3, 1.0 + i * 0.04, 3.9, mat(s.pick([0x8fb8d6, 0xf4dfe0, 0xd98b6a])));
      } else if (o.kind === 'taxi') s.prop('ev', 4.1, 3.75, HALF, [o.brand, 0xffffff], { y: 0.95, scale: 0.36 });
      else s.prop('plane-narrow', 4.1, 3.75, HALF, [o.brand, 0xffffff], { y: 0.95, scale: 0.05 });
      s.figure(3.0, 2.75, 0, { role: 'barista', brand: 0xffffff, pose: 2 });
      s.figure(4.9, 4.8, Math.PI, { role: 'barista', brand: 0xffffff, pose: 2 });
      if (L >= 2) s.figure(2.2, 1.15, Math.PI, { role: 'barista', brand: 0xffffff, pose: 2 });
      if (L >= 3) { s.figure(5.2, 1.15, Math.PI, { role: 'barista', brand: 0xffffff, pose: 7 }); s.both(W - 1.0, 0, 4.9, -HALF, (q, m) => { q.box(-0.7, 0, -0.45, 0.7, 2.0, 0.45, mat(0xe8ecee)); m.box(-0.55, 0.9, 0.45, 0.55, 1.8, 0.456, mat(0x8fe0c0, { em: 0.7 })); }); }
      place(1.6, 5.4, HALF, 1, true);
      s.plant(0.45, 0.95, 1.1, 'palm', 0xffffff);
      break;
    }
    case 'ops': {
      // New York on the wall, with a pin for every idea
      s.on('R', 3.3, 0.85, () => {
        b.box(-2.0, 0, 0, 2.0, 1.95, 0.05, mat(0x27425a));
        const land = mat(0x9fb8a0);
        b.quad([-0.5, 0.1, 0.054], [0.0, 0.1, 0.054], [0.5, 1.85, 0.054], [0.05, 1.85, 0.054], land).quad([0.35, 0.08, 0.054], [1.9, 0.08, 0.054], [1.9, 1.2, 0.054], [0.75, 1.0, 0.054], land).quad([-1.9, 0.08, 0.054], [-0.95, 0.08, 0.054], [-0.35, 1.85, 0.054], [-1.9, 1.85, 0.054], land);
        for (let i = 0; i < 12 + L * 5; i++) b.cbox(-0.2 + s.r() * 0.5 + (i % 3 === 0 ? 0.7 : 0), 0.2 + s.r() * 1.4 * (i % 3 === 0 ? 0.6 : 1), 0.075, 0.06, 0.06, 0.05, mat(s.pick([o.brand, 0xf7d560, 0xd8412f])));
      });
      s.longTable(2.0, 2.9, 5.6, 4.1, 0xe3cfae, 0x59626a, 0.92);
      for (let i = 0; i < 5; i++) b.box(2.2 + i * 0.66, 0.92, 3.1 + (i % 2) * 0.3, 2.62 + i * 0.66, 0.925, 3.65 + (i % 2) * 0.2, mat(s.pick([0xffffff, 0x9ec7ee, 0xf4efe2])));
      s.box3(5.2, 3.3, 0.3, 0.22, 0.3, 0xc49a68, 0.3, 0.92);
      s.figure(2.9, 2.5, 0, { role: 'desk', pose: 6 });
      s.figure(4.4, 2.5, 0, { role: 'suit', pose: 2 });
      s.figure(3.6, 4.55, Math.PI, { role: 'desk', pose: 2 });
      place(2.0, 5.7, 0, 1);
      place(4.0, 5.7, 0, 1, L >= 2);
      if (L >= 2) place(6.0, 5.7, 0, 2);
      s.clock('R', 5.85, 2.35, 0.26, 0x33475b).clock('R', 6.5, 2.35, 0.2, 0x59626a).clock('R', 7.05, 2.35, 0.2, 0x59626a);
      for (let i = 0; i < 5; i++) s.box3(W - 0.7 - (i % 2) * 0.75, 3.0 + Math.floor(i / 2) * 0.7, 0.66, 0.55, 0.6, i % 2 ? 0xd0a976 : 0xc49a68, 0.05 * i);
      s.box3(W - 0.75, 3.05, 0.6, 0.45, 0.55, 0xd0a976, 0.2, 0.55);
      walker([[doorX, 0.8, 1], [doorX - 0.7, 2.2], [6.3, 2.3, 4, -HALF], [6.4, 4.7], [W - 2.2, 4.4, 3, HALF], [doorX - 0.9, 2.2]], 4);
      break;
    }
    case 'exec': {
      s.rug(4.5, 3.6, 4.6, 3.6, mixColor(o.brand, 0x2a1c18, 0.35), 0xc79a45, L >= 3 ? PAT.WALLPAPER : PAT.FLAT);
      // the desk, its owner and the view
      s.both(3.2, 0, 2.6, 0, (q) => {
        q.box(-1.15, 0.08, -0.45, 1.15, 0.76, 0.45, mat(0x5b3826, { pat: PAT.TILES, c2: 0x66412d, cw: 0.77, ch: 0.7, fx: 0.3 }), { top: mat(0x7a4d33) });
        q.box(-1.22, 0.76, -0.52, 1.22, 0.82, 0.52, mat(0x7a4d33));
      });
      s.tableLamp(2.25, 0.82, 2.55, 0xc79a45).laptop(3.2, 0.82, 2.45, 0, 0x3a4046);
      b.box(3.75, 0.82, 2.4, 4.05, 0.9, 2.75, mat(0xf4efe2));
      s.chair(3.2, 1.75, 0, 'office', 0x2a1c18, 0xc79a45);
      s.figure(3.2, 1.78, 0, { role: 'suit', pose: 3, item: 0 });
      s.chair(2.6, 3.75, Math.PI, 'velvet', 0x8a4a35).chair(3.8, 3.75, Math.PI, 'velvet', 0x8a4a35);
      if ((o.boss ?? 0) > 0) s.figure(3.8, 3.75, Math.PI, { role: 'suit', pose: 1, item: 0 });
      s.sofa(7.6, 4.4, -HALF, 1.9, 0x8a4a35, 0xc79a45).table(6.4, 4.4, 0.42, 0xf4efe6, 0xc79a45, 'marble', 0.42);
      s.mug(6.35, 0.42, 4.3).mug(6.55, 0.42, 4.55);
      if ((o.boss ?? 0) > 1) s.figure(7.5, 4.0, -HALF, { role: 'suit', pose: 1, item: 0 });
      if ((o.boss ?? 0) > 2) s.figure(7.5, 4.8, -HALF, { role: 'suit', pose: 1, item: 0 });
      s.bookcase('R', 6.25, 1.7, 2.5, 0x5b3826, [0x74303a, 0x2f4a3f, 0xc79a45, 0x33475b, 0xe7dcc3]);
      s.sign('R', 3.2, 1.5, 1.05, o.brand, o.ink);
      if (L >= 2) { s.picture('R', 1.5, 1.45, 1.1, 0.85, 0xc79a45, 0x2f5f73, 0xf2b48c, 0); s.plant(0.55, 0.6, 1.5, 'palm', 0xc79a45); }
      if (L >= 3) {
        // globe
        b.lathe(1.2, 5.6, [[0.24, 0], [0.05, 0.1], [0.04, 0.42]], 10, mat(0x5b3826));
        b.blob(1.2, 0.78, 5.6, 0.34, 0.34, 0.34, 16, 10, mat(0x3f7f9c)).blob(1.38, 0.88, 5.72, 0.2, 0.22, 0.17, 8, 6, mat(0x8fae5a)).blob(1.02, 0.72, 5.82, 0.15, 0.2, 0.1, 8, 6, mat(0x8fae5a));
        s.chandelier(5.2, 4.2, 2.45, 0.45);
      }
      s.floorLamp(8.3, 5.9, 0xc79a45);
      break;
    }
    case 'deals':
    case 'ibank': {
      const m = 0x6b4530;
      s.rug(4.3, 3.8, 5.6, 3.4, 0x1f3733, 0xb98d45);
      b.extrude([[1.9, 3.2], [2.3, 2.95], [6.3, 2.95], [6.7, 3.2], [6.7, 4.4], [6.3, 4.65], [2.3, 4.65], [1.9, 4.4]].map(([x, z]) => [x, z] as [number, number]), 0.68, 0.76, mat(shade(m, 0.8)), { top: mat(m) });
      b.box(2.7, 0, 3.6, 3.1, 0.68, 4.0, mat(0x2e2520)).box(5.5, 0, 3.6, 5.9, 0.68, 4.0, mat(0x2e2520));
      const xs = [2.7, 3.75, 4.8, 5.85];
      xs.forEach((x, i) => {
        s.chair(x, 2.5, 0, 'office', 0x2a1c18, 0xb98d45);
        s.chair(x, 5.1, Math.PI, 'office', 0x2a1c18, 0xb98d45);
        if (i < 1 + L) s.figure(x, 2.5, 0, { role: 'suit', pose: i === 1 ? 6 : 1, item: 0 });
        if (i < L) s.figure(x, 5.1, Math.PI, { role: 'suit', pose: 1, item: 0 });
        b.box(x - 0.14, 0.76, 3.1, x + 0.1, 0.77, 3.42, mat(0xffffff)).box(x - 0.14, 0.76, 4.16, x + 0.1, 0.77, 4.5, mat(0xffffff));
        s.mug(x + 0.24, 0.76, 3.2, 0xe7dcc3);
      });
      s.graph('R', 3.1, 1.2, 2.2, 1.25, 0x63d69a);
      s.sign('R', 5.4, 1.45, 0.85, o.brand, o.ink);
      for (const x of [3.1, 4.3, 5.5]) s.pendant(x, 3.8, 2.05, 0xb98d45, 'dome');
      s.cabinet(6.6, 0.4, 0, 1.4, 0.85, 0.5, m, 2, 0xb98d45);
      b.lathe(6.4, 0.4, [[0.09, 0.85], [0.1, 0.98], [0.03, 1.1], [0.035, 1.16]], 10, mat(0xc8773d));
      for (const x of [6.7, 6.9]) b.cyl(x, 0.45, 0.04, 0.85, 0.95, 8, mat(0xdcecef), null);
      s.plant(0.55, 6.5, 1.3, 'palm', 0xb98d45).plant(W - 0.5, 3.4, 1.1, 'fig', 0xb98d45);
      break;
    }
    default: {
      // reception: the name on the wall and people who know where to go
      s.sign('R', 3.4, 1.35, 1.35, o.brand, o.ink);
      s.counter(2.2, 1.7, 4.8, 2.3, 1.05, mat(o.brand, { pat: PAT.CORRUGATED, cw: 0.16, ch: 1 }), 0xf4efe6);
      s.monitor(2.8, 1.05, 2.0, Math.PI, 0.42);
      s.figure(3.3, 1.25, 0, { role: 'desk', pose: 2 });
      s.sofa(0.72, 3.9, HALF, 1.9, 0x5f7f8c).roundRug(1.8, 3.9, 1.1, 0xe7dcc8, o.brand).table(1.85, 3.9, 0.38, 0xd9b27c, 0x59626a, 'round', 0.42);
      s.figure(0.82, 3.5, HALF, { role: 'suit', pose: 1, item: 0 });
      place(5.4, 4.4, 0, 1);
      place(7.2, 4.4, 0, 1);
      place(6.3, 6.1, 0, 1);
      s.picture('R', 5.9, 1.4, 1.2, 0.85, 0x59626a, 0x8fb8d6, 0xf2c46d, 2);
      s.plant(0.5, 6.5, 1.4, 'fig').plant(W - 0.45, 2.8, 1.1, 'snake', o.brand);
      walker([[doorX, 0.8, 1], [doorX - 0.4, 3.0], [4.4, 3.2, 4, Math.PI], [2.9, 5.4], [4.6, 5.6, 3, HALF], [2.9, 5.4], [4.4, 3.2], [doorX - 0.4, 3.0]], 3, 'suit');
    }
  }
  if (!rich && L >= 1) for (let x = 2.4; x < W - 1; x += 2.6) s.pendant(x, 3.9, 2.55, 0x59626a, 'tube');
  if (L >= 2 && !rich && o.floor !== 'lab' && o.floor !== 'marketing' && o.floor !== 'finance') s.plant(W - 0.45, D - 0.5, 1.2, 'fig', o.brand);
  return s;
}
