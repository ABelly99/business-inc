/** JFK: an aircraft at the gate, seen from the control tower. */
import { mat, PAT, shade } from '../gfx/mesh';
import { HALF, Room, type Stop } from './kit';

export interface ApronLook {
  /** aircraft types in the fleet, the most used first */
  planes: string[];
  lounge: number;
  util: number;
  brand: number;
  ink: number;
  seed: number;
}
const MODEL: Record<string, string> = { prop: 'plane-prop', jet: 'plane-narrow', long: 'plane-narrow', wide: 'plane-wide' };
export function apron(o: ApronLook): Room {
  const s = new Room(o.seed);
  const t = o.planes[0] ?? 'jet';
  // no aircraft yet: an empty stand that waits for the first one
  const empty = !o.planes.length;
  const big = t === 'wide' ? 1 : t === 'prop' ? 0.56 : 0.76;
  const W = 62 * big;
  const D = 66 * big;
  s.size(W, D, 13 * big);
  s.low = 0;
  s.night = 0.3;
  const { b, n } = s;
  // the field runs out of the picture on all sides
  const far = 60 * big;
  n.face([-far, 0, D + far], [W + far, 0, D + far], [W + far, 0, 0], [-far, 0, 0], mat(0x9a9fa2, { pat: PAT.PAVEMENT, cw: 7.5, ch: 7.5 }), [-far, D + far, W + far, 0]);
  n.quad([-far, -0.02, 0], [W + far, -0.02, 0], [W + far, -0.02, -far * 1.6], [-far, -0.02, -far * 1.6], mat(0x86a657));
  n.quad([-far, 0, -14 * big], [W + far, 0, -14 * big], [W + far, 0, -26 * big], [-far, 0, -26 * big], mat(0x7c8286, { pat: PAT.RUNWAY, c2: 0xf0efe9, cw: 9, ch: 12 * big }));
  const k = big;
  const cx = W * 0.47;
  const cz = D * 0.56;
  // terminal
  const th = 9 * k;
  const td = 11 * k;
  b.box(-far, 0, 0, W + far, 3.2 * k, td, mat(0xd9dcda), { top: mat(0xcfd3d2) });
  b.box(-far, 3.2 * k, 0, W + far, th, td, mat(0x9fc6d2, { pat: PAT.RIBBON, c2: 0xcfe6ea, cw: 2.4 * k, ch: th - 3.2 * k, fy: 0.86, lit: 0.85 }), { top: mat(0xe7e9e7, { pat: PAT.ROOF, cw: 4, ch: 4 }) });
  b.box(-far, th, -0.1, W + far, th + 0.7 * k, td + 1.4 * k, mat(0xf1f2ef), { top: mat(0xe3e6e4, { pat: PAT.ROOF, cw: 5, ch: 5 }) });
  b.box(W * 0.02, th + 0.7 * k, 2 * k, W * 0.02 + 5 * k, th + 2.4 * k, 6 * k, mat(0xc4c9c9)).box(W * 0.78, th + 0.7 * k, 3 * k, W * 0.78 + 7 * k, th + 2 * k, 7 * k, mat(0xc4c9c9));
  for (let x = 2.5 * k - far; x < W + far; x += 9 * k) b.box(x, 0, td, x + 3.6 * k, 2.6 * k, td + 0.05, mat(0x5a6066, { pat: PAT.CORRUGATED, cw: 0.4, ch: 1 }));
  // the company name in lights
  const S = 5.4 * k;
  b.push().translate(cx + 9 * k, th + 0.7 * k, td + 1.0 * k);
  b.box(-S / 2, 0, -0.3 * k, S / 2, S, 0, mat(shade(o.brand, 0.75)), { left: mat(o.brand) });
  b.quad([-S * 0.36, S * 0.14, 0.03], [S * 0.36, S * 0.14, 0.03], [S * 0.36, S * 0.86, 0.03], [-S * 0.36, S * 0.86, 0.03], mat(o.brand, { pat: PAT.LOGO, c2: o.ink, cw: S * 0.72, ch: S * 0.72, seed: 0 }));
  b.pop();
  // stand markings
  const yl = mat(0xf2c033);
  n.box(cx - 0.12, 0.01, td + 4 * k, cx + 0.12, 0.03, D, yl);
  n.box(cx - 3 * k, 0.01, td + 6.5 * k, cx + 3 * k, 0.03, td + 6.8 * k, yl);
  for (const x of [cx - 22 * k, cx + 22 * k]) n.box(x - 0.1, 0.01, td + 3 * k, x + 0.1, 0.03, D - 5 * k, mat(0xd8412f));
  n.box(-far, 0.01, D - 4 * k, W + far, 0.03, D - 3.7 * k, yl);
  n.box(-far, 0.01, D + 14 * k, W + far, 0.03, D + 14.3 * k, yl);
  // aircraft, nose to the glass
  if (!empty) s.prop(MODEL[t] ?? 'plane-narrow', cx, cz, Math.PI, [o.brand, o.ink]);
  const nose = t === 'wide' ? 26 : t === 'prop' ? 11.5 : 18;
  const doorZ = empty ? td + 8.5 * k : cz - nose * 0.62;
  const fr = t === 'wide' ? 2.7 : t === 'prop' ? 1.35 : 1.85;
  const deck = fr + (t === 'prop' ? 0.9 : 1.6);
  if (t === 'prop') {
    // a small one gets stairs
    for (let i = 0; i < 7; i++) b.box(cx - fr - 0.6 - (6 - i) * 0.34, 0, doorZ - 0.6, cx - fr - 0.26 - (6 - i) * 0.34, (i + 1) * 0.26, doorZ + 0.6, mat(0xd9dddf));
    for (const z of [-0.6, 0.6]) b.beam([cx - fr - 2.7, 1.2, doorZ + z], [cx - fr - 0.3, 2.9, doorZ + z], 0.08, mat(o.brand));
  } else {
    // jet bridge
    const jx = cx - 9 * k;
    const jm = mat(0xe2e5e4, { pat: PAT.CORRUGATED, cw: 0.8, ch: 1 });
    const y0 = deck - 1.5;
    const y1 = deck + 1.5;
    b.box(jx - 1.5, y0, td - 0.5, jx + 1.5, y1, doorZ - 1.6, jm, { top: mat(0xf4f5f3) });
    b.box(jx - 1.9, y0 - 0.1, doorZ - 1.9, cx - fr - 0.5, y1 + 0.1, doorZ + 1.4, jm, { top: mat(0xf4f5f3), left: mat(o.brand) });
    b.box(cx - fr - 1.6, y0 - 0.2, doorZ - 2.0, cx - fr - 0.2, y1 + 0.25, doorZ + 1.5, mat(0x3a3f45));
    for (const z of [doorZ - 0.3, td + 5 * k]) {
      b.box(jx - 0.35, 0.9, z - 0.35, jx + 0.35, y0, z + 0.35, mat(0x8b9196));
      b.box(jx - 1.5, 0, z - 0.6, jx + 1.5, 1.0, z + 0.6, mat(0x26282b));
    }
  }
  // ground crew
  const cart = (x: number, z: number, rot: number, m: number) => {
    b.at(x, 0, z, rot, () => {
      b.box(-0.9, 0.35, -1.6, 0.9, 1.0, 0.4, mat(0xf2f4f4)).box(-0.75, 1.0, -0.6, 0.75, 1.9, 0.3, mat(o.brand)).box(-0.9, 0.35, 0.4, 0.9, 0.8, 1.6, mat(0xf2f4f4));
      for (const [i, j] of [[-0.8, -1.1], [0.8, -1.1], [-0.8, 1.1], [0.8, 1.1]]) b.box(i - 0.15, 0, j - 0.32, i + 0.15, 0.6, j + 0.32, mat(0x26282b));
      for (let q = 0; q < m; q++) {
        const zz = -3.6 - q * 3.1;
        b.box(-0.95, 0.5, zz - 1.25, 0.95, 0.7, zz + 1.25, mat(0x5a6066));
        for (const [i, j] of [[-0.75, -0.8], [0.75, -0.8], [-0.75, 0.8], [0.75, 0.8]]) b.box(i - 0.1, 0, zz + j - 0.22, i + 0.1, 0.44, zz + j + 0.22, mat(0x26282b));
        for (let i = 0; i < 9; i++) b.box(-0.85 + (i % 3) * 0.58, 0.7 + Math.floor(i / 6) * 0.42, zz - 1.1 + (Math.floor(i / 3) % 2) * 1.05, -0.35 + (i % 3) * 0.58, 1.08 + Math.floor(i / 6) * 0.42, zz - 0.2 + (Math.floor(i / 3) % 2) * 1.05, mat(s.pick([0x8a4b32, 0x3f5d6b, 0xd9a441, 0x6b5b86, 0x2f343a, 0xb8332f])));
        b.beam([0, 0.5, zz + 1.25], [0, 0.5, zz + 1.9], 0.1, mat(0x5a6066));
      }
    });
  };
  cart(cx + (empty ? 17 : 11) * k, cz + (empty ? -6 : 9) * k, empty ? 0.2 : -2.1, 2);
  if (!empty) cart(cx - 17 * k, cz + 16 * k, 0.7, 1);
  // fuel truck under the wing
  if (!empty) s.prop('truck', cx + 13.5 * k, cz - 5 * k, 2.7, [0xf2f4f4, o.brand], { scale: 1.15 });
  // conveyor at the hold
  if (!empty) b.at(cx + fr + 3.2, 0, cz - nose * 0.3, -HALF, () => {
    b.box(-0.6, 0.3, -2.4, 0.6, 0.8, 1.2, mat(0xf2c033));
    b.beam([0, 0.7, -2.4], [0, deck - fr * 0.55, 2.9], 0.9, mat(0x3a3f45), 0.16);
    for (const [i, j] of [[-0.6, -1.7], [0.6, -1.7], [-0.6, 0.7], [0.6, 0.7]]) b.box(i - 0.14, 0, j - 0.3, i + 0.14, 0.55, j + 0.3, mat(0x26282b));
  });
  // light masts
  for (const x of [W * 0.04, W * 0.96]) {
    b.beam([x, 0, td + 2.5 * k], [x, 13 * k, td + 2.5 * k], 0.3 * k, mat(0x8b9196));
    n.box(x - 1.2 * k, 12.6 * k, td + 2.2 * k, x + 1.2 * k, 13.3 * k, td + 2.9 * k, mat(0xfff2cf, { em: 1 }));
  }
  for (const [x, z] of [[cx - 17 * k, cz - 1.5 * k], [cx + 17 * k, cz - 1.5 * k], [cx, cz - nose - 3 * k], [cx - 6 * k, cz + nose + 2 * k], [cx + 6 * k, cz + nose + 2 * k]]) {
    b.lathe(x, z, [[0.34, 0], [0.34, 0.06], [0.22, 0.08], [0.1, 0.85], [0, 0.9]], 8, mat(0xe7702c));
  }
  const g = 1.25;
  const crew = (x: number, z: number, yaw: number, pose: number) => s.figure(x, z, yaw, { role: 'work', brand: 0xe7702c, pose, scale: g });
  if (empty) {
    crew(cx - 0.9, td + 8 * k, 0.5, 6);
    crew(cx + 1.1, td + 8.4 * k, -0.4, 0);
  } else {
    crew(cx, td + 4.6 * k, 0, 4);
    crew(cx + fr + 3.4, cz - nose * 0.3 + 1.6, 0, 2);
    crew(cx + 11 * k, cz - 2 * k, 0.6, 6);
    crew(cx - 7 * k, cz + 5 * k, 2.2, 0);
  }
  // people walk to the small aircraft, or along the glass
  const walk: Stop[] = t === 'prop'
    ? [{ x: cx - 11, z: td, go: 0, item: 6 }, { x: cx - fr - 3.4, z: doorZ, go: 7, item: 6 }, { x: cx - fr - 0.3, z: doorZ, y: 1.9, go: 2.6, item: 6 }]
    : [{ x: W * 0.1, z: td + 1.5 * k, go: 0 }, { x: W * 0.9, z: td + 1.5 * k, go: 34, stay: 2 }, { x: W * 0.1, z: td + 1.5 * k, go: 34, stay: 2 }];
  const len = walk.reduce((a, l) => a + l.go + (l.stay ?? 0), 0);
  const m = t === 'prop' ? Math.max(2, Math.round(o.util * 7)) : 2;
  for (let i = 0; i < m; i++) s.figure(0, 0, 0, { loop: walk, at: (len * i) / m, scale: g, ...(t === 'prop' ? {} : { outfit: 5, hair: 4 }) });
  // a tug with bags goes round
  const R: Stop[] = [];
  const pts: [number, number][] = [[W * 0.08, td + 5 * k], [W * 0.08, D - 8 * k], [W * 0.14, D - 6 * k], [W * 0.86, D - 6 * k], [W * 0.92, D - 8 * k], [W * 0.92, td + 5 * k], [W * 0.86, td + 3.4 * k], [W * 0.14, td + 3.4 * k]];
  pts.forEach(([x, z], i) => {
    const [px, pz] = pts[(i + pts.length - 1) % pts.length];
    R.push({ x, z, go: Math.hypot(x - px, z - pz) / 6.5 });
  });
  s.prop('van', 0, 0, 0, [0xf2f4f4, o.brand], { loop: R });
  s.prop('truck', 0, 0, 0, [o.brand, 0xf2f4f4], { loop: R, at: R.reduce((a, l) => a + l.go, 0) * 0.55 });
  const sp = t === 'wide' ? 25 : t === 'prop' ? 13 : 17;
  s.frame = [[cx - sp * 0.55, 0, cz + nose * 0.72], [cx + sp * 1.05, 0, cz - nose * 0.45], [cx - sp * 0.6, th * 0.9, td * 0.75], [cx + sp * 0.62, 0, cz + nose * 0.7]];
  s.lit = { x0: cx - sp * 2.4, z0: -2, x1: cx + sp * 2.4, z1: cz + nose * 2, h: 14 * k };
  return s;
}
