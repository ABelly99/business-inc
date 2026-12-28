import { type Mat, MeshBuilder, type P2, mat, triangulate } from '../mesh';

const W = 0xffffff;
const DARK = 0x23272c;
const GLASS = 0x37474f;

/** Extrude a side profile ([z,y] points) across the x axis. Used for vehicles and furniture. */
export function slabX(b: MeshBuilder, pts: P2[], x0: number, x1: number, m: Mat, cap: Mat = m) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  const P = area > 0 ? pts : [...pts].reverse();
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    const q = P[(i + 1) % P.length];
    b.quad([x0, p[1], p[0]], [x1, p[1], p[0]], [x1, q[1], q[0]], [x0, q[1], q[0]], m);
  }
  const t = triangulate(P);
  for (let i = 0; i < t.length; i += 3) {
    const [a, c, d] = [P[t[i]], P[t[i + 1]], P[t[i + 2]]];
    b.tri([x0, a[1], a[0]], [x0, c[1], c[0]], [x0, d[1], d[0]], cap);
    b.tri([x1, a[1], a[0]], [x1, d[1], d[0]], [x1, c[1], c[0]], cap);
  }
}

function wheel(b: MeshBuilder, x: number, y: number, z: number, r: number, w: number) {
  b.push().translate(x, y, z).rotZ(-Math.PI / 2);
  b.cyl(0, 0, r, -w / 2, w / 2, 12, mat(0x1c1e21), mat(0x8c9196));
  b.pop();
  b.push().translate(x, y, z).rotZ(Math.PI / 2);
  b.disc(0, w / 2, 0, r, 12, mat(0x2a2d31));
  b.disc(0, w / 2 + 0.01, 0, r * 0.58, 10, mat(0xaab0b5));
  b.pop();
  b.push().translate(x, y, z).rotZ(-Math.PI / 2);
  b.disc(0, w / 2 + 0.01, 0, r * 0.99, 12, mat(0x2a2d31));
  b.disc(0, w / 2 + 0.02, 0, r * 0.58, 10, mat(0xaab0b5));
  b.pop();
}

export type CarKind = 'sedan' | 'cab' | 'suv' | 'van' | 'bus' | 'truck' | 'limo' | 'ev';

/** Vehicles face +z. Slot 1 = body colour, slot 2 = accent. */
export function carMesh(kind: CarKind, b = new MeshBuilder()): MeshBuilder {
  const body = mat(W);
  const glass = mat(GLASS);
  const paint = (fn: () => void, s = 1) => {
    b.slot = s;
    fn();
    b.slot = 0;
  };
  const lights = (w: number, y: number, zf: number, zr: number, s = 1) => {
    for (const x of [-1, 1]) {
      b.cbox(x * (w / 2 - 0.26), y, zf, 0.36 * s, 0.13 * s, 0.05, mat(0xfff4d2, { em: 1 }));
      b.cbox(x * (w / 2 - 0.24), y + 0.04, zr, 0.34 * s, 0.13 * s, 0.05, mat(0xd8342c, { em: 1 }));
    }
  };
  if (kind === 'sedan' || kind === 'cab' || kind === 'ev' || kind === 'limo') {
    const L = kind === 'limo' ? 2.55 : 2.25;
    const w = 0.9;
    paint(() =>
      slabX(
        b,
        [
          [-L, 0.3],
          [L - 0.05, 0.3],
          [L, 0.58],
          [L - 0.12, 0.78],
          [L * 0.46, 0.93],
          [-L * 0.72, 0.95],
          [-L + 0.04, 0.86],
        ],
        -w,
        w,
        body,
      ),
    );
    const roofY = kind === 'ev' ? 1.46 : 1.42;
    slabX(
      b,
      [
        [-L * 0.76, 0.93],
        [L * 0.42, 0.93],
        [L * 0.13, roofY],
        [-L * 0.46, roofY],
      ],
      -w + 0.1,
      w - 0.1,
      glass,
    );
    paint(() => {
      slabX(
        b,
        [
          [-L * 0.47, roofY - 0.03],
          [L * 0.14, roofY - 0.03],
          [L * 0.1, roofY + 0.05],
          [-L * 0.43, roofY + 0.05],
        ],
        -w + 0.08,
        w - 0.08,
        body,
      );
      b.box(-w + 0.09, 0.93, -0.18, w - 0.09, roofY, -0.08, body, { skip: 'tb' });
    });
    b.box(-w - 0.01, 0.3, -L + 0.15, w + 0.01, 0.4, L - 0.2, mat(DARK), { skip: 't' });
    lights(w * 2, 0.62, L - 0.02, -L + 0.01);
    for (const x of [-w + 0.08, w - 0.08]) for (const z of [-L * 0.62, L * 0.64]) wheel(b, x, 0.33, z, 0.33, 0.24);
    if (kind === 'cab') {
      b.cbox(0, roofY + 0.05, -0.35, 0.72, 0.2, 0.26, mat(0xfff0b8, { em: 1 }));
      paint(() => b.box(-w - 0.015, 0.62, -L * 0.6, w + 0.015, 0.72, L * 0.5, body, { skip: 'tb' }), 2);
    }
    if (kind === 'ev') paint(() => b.box(-w - 0.015, 0.46, -L * 0.6, w + 0.015, 0.54, L * 0.5, body, { skip: 'tb' }), 2);
  } else if (kind === 'suv') {
    const L = 2.3;
    const w = 0.95;
    paint(() =>
      slabX(b, [[-L, 0.36], [L, 0.36], [L, 0.8], [L * 0.94, 1.0], [L * 0.44, 1.08], [-L, 1.08]], -w, w, body),
    );
    slabX(b, [[-L + 0.08, 1.06], [L * 0.42, 1.06], [L * 0.16, 1.68], [-L * 0.9, 1.68]], -w + 0.1, w - 0.1, glass);
    paint(() => {
      slabX(b, [[-L * 0.92, 1.64], [L * 0.17, 1.64], [L * 0.13, 1.74], [-L * 0.88, 1.74]], -w + 0.07, w - 0.07, body);
      b.box(-w + 0.08, 1.06, -0.3, w - 0.08, 1.68, -0.18, body, { skip: 'tb' });
    });
    lights(w * 2, 0.74, L, -L);
    for (const x of [-w + 0.08, w - 0.08]) for (const z of [-L * 0.6, L * 0.62]) wheel(b, x, 0.38, z, 0.38, 0.26);
  } else if (kind === 'van') {
    const L = 2.7;
    const w = 1.0;
    paint(() =>
      slabX(b, [[-L, 0.36], [L, 0.36], [L, 0.95], [L * 0.74, 1.2], [L * 0.52, 2.1], [-L, 2.15]], -w, w, body),
    );
    slabX(b, [[L * 0.4, 1.24], [L * 0.75, 1.24], [L * 0.56, 1.98], [L * 0.4, 1.98]], -w - 0.012, w + 0.012, glass);
    b.quad([-w + 0.1, 1.26, L * 0.735], [w - 0.1, 1.26, L * 0.735], [w - 0.1, 2.02, L * 0.555], [-w + 0.1, 2.02, L * 0.555], glass);
    paint(() => b.box(-w - 0.015, 0.8, -L + 0.1, w + 0.015, 1.15, L * 0.3, body, { skip: 'tb' }), 2);
    lights(w * 2, 0.78, L, -L);
    for (const x of [-w + 0.08, w - 0.08]) for (const z of [-L * 0.62, L * 0.62]) wheel(b, x, 0.38, z, 0.38, 0.26);
  } else if (kind === 'bus') {
    const L = 5.6;
    const w = 1.28;
    paint(() => b.box(-w, 0.42, -L, w, 3.05, L, body));
    b.box(-w - 0.015, 1.35, -L + 0.35, w + 0.015, 2.45, L - 0.3, glass, { skip: 'tb' });
    b.box(-w + 0.12, 1.1, L - 0.1, w - 0.12, 2.6, L + 0.015, glass, { skip: 'tbLR' });
    b.box(-w + 0.2, 2.66, L - 0.1, w - 0.2, 2.94, L + 0.02, mat(0xffb03a, { em: 0.9 }), { skip: 'tbLR' });
    paint(() => {
      for (let z = -L + 1.6; z < L - 0.6; z += 1.45) b.box(-w - 0.02, 1.35, z, w + 0.02, 2.45, z + 0.09, body, { skip: 'tb' });
    });
    paint(() => b.box(-w - 0.02, 0.72, -L + 0.05, w + 0.02, 1.08, L - 0.05, body, { skip: 'tb' }), 2);
    b.cbox(0, 3.05, -L + 2, 1.7, 0.24, 2.4, mat(0xd6dadd));
    b.cbox(0, 3.05, 1.6, 1.5, 0.18, 1.8, mat(0xd6dadd));
    lights(w * 2, 0.62, L + 0.01, -L);
    for (const x of [-w + 0.1, w - 0.1]) for (const z of [-L * 0.55, L * 0.58]) wheel(b, x, 0.46, z, 0.46, 0.3);
  } else {
    // truck
    const w = 1.15;
    paint(() => slabX(b, [[1.3, 0.5], [3.5, 0.5], [3.5, 1.35], [3.25, 1.5], [3.0, 2.35], [1.3, 2.35]], -w + 0.05, w - 0.05, body));
    b.quad([-w + 0.18, 1.54, 3.265], [w - 0.18, 1.54, 3.265], [w - 0.18, 2.25, 3.045], [-w + 0.18, 2.25, 3.045], glass);
    slabX(b, [[1.9, 1.5], [3.1, 1.5], [2.95, 2.15], [1.9, 2.15]], -w + 0.035, w - 0.035, glass);
    b.box(-w, 0.75, -3.6, w, 3.15, 1.15, mat(0xe9ebe8), {});
    paint(() => b.box(-w - 0.015, 1.3, -3.4, w + 0.015, 2.2, 0.9, body, { skip: 'tb' }), 2);
    b.box(-w + 0.2, 0.5, -3.5, w - 0.2, 0.75, 1.3, mat(DARK));
    lights(w * 2, 0.75, 3.51, -3.61);
    for (const x of [-w + 0.12, w - 0.12]) for (const z of [-2.5, 2.4]) wheel(b, x, 0.46, z, 0.46, 0.3);
  }
  return b;
}

/** The same vehicles for a view from high above: right shape and colours, a tenth of the triangles. */
export function farCar(kind: CarKind, b = new MeshBuilder()): MeshBuilder {
  const body = mat(W);
  const glass = mat(GLASS);
  const tyre = mat(0x1c1e21);
  const paint = (fn: () => void, s = 1) => {
    b.slot = s;
    fn();
    b.slot = 0;
  };
  const wheels = (w: number, r: number, zs: number[]) => {
    for (const z of zs) b.box(-w - 0.02, 0.04, z - r, w + 0.02, r * 2, z + r, tyre, { skip: 'tblL' });
  };
  const cabin = (w: number, z0: number, z1: number, t0: number, t1: number, y: number, top: number) => {
    slabX(b, [[z0, y], [z1, y], [t1, top], [t0, top]], -w, w, glass);
    paint(() => b.quad([-w, top + 0.02, t1], [w, top + 0.02, t1], [w, top + 0.02, t0], [-w, top + 0.02, t0], body));
  };
  if (kind === 'sedan' || kind === 'cab' || kind === 'ev' || kind === 'limo') {
    const L = kind === 'limo' ? 2.55 : 2.25;
    paint(() => b.box(-0.9, 0.3, -L, 0.9, 0.93, L, body, { skip: 'b' }));
    cabin(0.8, -L * 0.76, L * 0.42, -L * 0.46, L * 0.13, 0.93, 1.44);
    if (kind === 'cab') b.box(-0.36, 1.44, -0.48, 0.36, 1.66, -0.22, mat(0xfff0b8, { em: 1 }), { skip: 'b' });
    wheels(0.9, 0.33, [-L * 0.62, L * 0.64]);
  } else if (kind === 'suv') {
    paint(() => b.box(-0.95, 0.36, -2.3, 0.95, 1.06, 2.3, body, { skip: 'b' }));
    cabin(0.85, -2.2, 0.97, -2.07, 0.37, 1.06, 1.7);
    wheels(0.95, 0.38, [-1.38, 1.43]);
  } else if (kind === 'van') {
    paint(() => {
      b.box(-1, 0.36, -2.7, 1, 2.13, 1.5, body, { skip: 'b' });
      b.box(-1, 0.36, 1.5, 1, 1.15, 2.7, body, { skip: 'bL' });
    });
    b.quad([-0.92, 1.15, 2.1], [0.92, 1.15, 2.1], [0.92, 2.0, 1.52], [-0.92, 2.0, 1.52], glass);
    wheels(1, 0.38, [-1.67, 1.67]);
  } else if (kind === 'bus') {
    paint(() => b.box(-1.28, 0.42, -5.6, 1.28, 3.05, 5.6, body, { skip: 'b' }));
    b.box(-1.3, 1.35, -5.25, 1.3, 2.45, 5.3, glass, { skip: 'tblL' });
    b.box(-1.16, 1.1, 5.5, 1.16, 2.6, 5.62, glass, { skip: 'tbrLR' });
    paint(() => b.box(-1.3, 0.72, -5.55, 1.3, 1.08, 5.55, body, { skip: 'tblL' }), 2);
    wheels(1.28, 0.46, [-3.08, 3.25]);
  } else {
    paint(() => b.box(-1.1, 0.5, 1.3, 1.1, 2.3, 3.3, body, { skip: 'b' }));
    b.quad([-0.97, 1.5, 3.32], [0.97, 1.5, 3.32], [0.97, 2.2, 3.32], [-0.97, 2.2, 3.32], glass);
    b.box(-1.15, 0.75, -3.6, 1.15, 3.15, 1.15, mat(0xe9ebe8), { skip: 'b' });
    paint(() => b.box(-1.17, 1.3, -3.4, 1.17, 2.2, 0.9, body, { skip: 'tblL' }), 2);
    wheels(1.15, 0.46, [-2.5, 2.4]);
  }
  return b;
}

/**
 * One mesh holds every hairstyle, outfit and carried item; the shader hides the variants an instance does not use.
 * Slots: 1 skin, 2 hair, 3 top, 4 bottoms, 5 shoes / accent. The figure faces +z and stands 1.75 tall.
 */
export function personMesh(b = new MeshBuilder()): MeshBuilder {
  const m = mat(W);
  const part = (slot: number, bone: number, fn: () => void, group = 0, variants: number[] = []) => {
    b.slot = slot;
    b.bone = bone;
    b.group = group;
    b.mask = variants.reduce((s, v) => s | (1 << v), 0);
    fn();
    b.slot = b.bone = b.group = b.mask = 0;
  };
  const limb = (x: number, y0: number, y1: number, r0: number, r1: number, sz = 1) =>
    b.lathe(x, 0, [[0.001, y0 - r0 * 0.4], [r0, y0], [r1, y1], [0.001, y1 + r1 * 0.4]], 7, m, { sz });
  // legs
  for (const s of [1, -1]) {
    const L = s === 1;
    const x = 0.095 * s;
    part(4, L ? 2 : 3, () => limb(x, 0.47, 0.92, 0.074, 0.098, 1.05), 2, [0, 2, 3, 4, 5, 6]);
    part(4, L ? 4 : 5, () => limb(x, 0.09, 0.5, 0.056, 0.074, 1.05), 2, [0, 2, 3, 4, 5, 6]);
    part(1, L ? 4 : 5, () => limb(x, 0.09, 0.5, 0.042, 0.062), 2, [1, 7]);
    part(5, L ? 4 : 5, () => {
      b.box(x - 0.052, 0, -0.075, x + 0.052, 0.085, 0.165, m, {});
    });
    // arms
    const ax = 0.222 * s;
    const ex = 0.238 * s;
    part(3, L ? 6 : 7, () => b.lathe(ax, 0, [[0.045, 1.1], [0.06, 1.37], [0.05, 1.43], [0.001, 1.455]], 7, m));
    part(3, L ? 8 : 9, () => limb(ex, 0.9, 1.13, 0.036, 0.046), 2, [0, 2, 4, 5]);
    part(1, L ? 8 : 9, () => limb(ex, 0.88, 1.13, 0.032, 0.042), 2, [1, 3, 6, 7]);
    part(1, L ? 8 : 9, () => b.blob(ex, 0.85, 0.01, 0.036, 0.05, 0.04, 6, 4, m));
  }
  // torso
  part(3, 0, () =>
    b.lathe(0, 0, [[0.001, 0.86], [0.155, 0.87], [0.152, 1.05], [0.178, 1.28], [0.186, 1.38], [0.13, 1.465], [0.05, 1.49]], 10, m, {
      sz: 0.66,
    }),
  );
  part(1, 0, () => b.cyl(0, 0, 0.05, 1.44, 1.56, 7, m, null));
  // dress and skirt
  part(3, 0, () => b.lathe(0, 0, [[0.235, 0.52], [0.17, 0.92], [0.15, 1.02]], 10, m, { sz: 0.78 }), 2, [1]);
  part(4, 0, () => b.lathe(0, 0, [[0.2, 0.5], [0.175, 0.86], [0.15, 0.96]], 10, m, { sz: 0.75 }), 2, [7]);
  // suit: shirt front, tie, jacket tails
  part(0, 0, () => {
    b.tri([-0.055, 1.44, 0.092], [0, 1.16, 0.127], [0.055, 1.44, 0.092], mat(0xf6f6f3));
    b.box(-0.014, 1.17, 0.12, 0.014, 1.41, 0.128, mat(0x9c2f38));
  }, 2, [2]);
  part(3, 0, () => b.lathe(0, 0, [[0.178, 0.76], [0.162, 0.95]], 10, m, { sz: 0.7 }), 2, [2]);
  // apron
  part(5, 0, () => {
    b.quad([-0.135, 0.56, 0.135], [0.135, 0.56, 0.135], [0.12, 1.02, 0.112], [-0.12, 1.02, 0.112], m);
    b.quad([-0.12, 1.02, 0.112], [0.12, 1.02, 0.112], [0.085, 1.34, 0.128], [-0.085, 1.34, 0.128], m);
    b.box(-0.162, 0.99, -0.107, 0.162, 1.03, 0.114, m, {});
  }, 2, [3]);
  // long coat
  part(3, 0, () => b.lathe(0, 0, [[0.225, 0.5], [0.19, 0.8], [0.172, 1.0]], 10, m, { sz: 0.74 }), 2, [4]);
  // hi-vis / uniform bands
  part(5, 0, () => {
    b.lathe(0, 0, [[0.17, 1.06], [0.176, 1.12]], 10, m, { sz: 0.68 });
    b.lathe(0, 0, [[0.188, 1.26], [0.192, 1.32]], 10, m, { sz: 0.68 });
  }, 2, [5]);
  // head
  part(1, 1, () => {
    b.blob(0, 1.655, 0.004, 0.098, 0.128, 0.112, 10, 7, m);
    b.blob(0, 1.645, 0.112, 0.016, 0.024, 0.018, 5, 3, m);
  });
  const cap = (ry: number, y: number, back = 0.02, r = 0.112) => {
    const prof: P2[] = [];
    for (let i = 0; i <= 4; i++) {
      const t = (i / 4) * (Math.PI / 2);
      prof.push([Math.cos(t) * r, y + Math.sin(t) * ry]);
    }
    b.push().translate(0, 0, -back);
    b.lathe(0, 0, prof, 10, m, { sz: 1.1 });
    b.pop();
  };
  part(2, 1, () => cap(0.13, 1.68), 1, [0, 1, 2, 5, 6, 7]);
  part(2, 1, () => b.blob(0, 1.655, -0.045, 0.11, 0.115, 0.085, 9, 6, m), 1, [0, 1, 2, 6, 7]);
  part(2, 1, () => b.box(-0.105, 1.36, -0.125, 0.105, 1.68, -0.03, m, {}), 1, [1]);
  part(2, 1, () => {
    b.box(-0.118, 1.52, -0.12, -0.085, 1.72, 0.045, m);
    b.box(0.085, 1.52, -0.12, 0.118, 1.72, 0.045, m);
    b.box(-0.11, 1.5, -0.13, 0.11, 1.7, -0.05, m);
  }, 1, [6]);
  part(2, 1, () => b.blob(0, 1.81, -0.075, 0.055, 0.05, 0.055, 8, 5, m), 1, [2]);
  part(2, 1, () => b.blob(0, 1.72, -0.02, 0.148, 0.13, 0.14, 10, 7, m), 1, [5]);
  part(2, 1, () => b.box(-0.105, 1.7, 0.06, 0.05, 1.775, 0.115, m), 1, [7]);
  part(2, 1, () => {
    b.lathe(0, 0.012, [[0.07, 1.525], [0.098, 1.57], [0.1, 1.63]], 9, m, { sz: 1.12 });
  }, 1, [3]);
  part(5, 1, () => {
    cap(0.115, 1.69, 0.0, 0.114);
    b.box(-0.085, 1.69, 0.09, 0.085, 1.705, 0.2, m, { bottom: true });
  }, 1, [4]);
  part(2, 1, () => b.blob(0, 1.63, -0.05, 0.106, 0.09, 0.075, 8, 5, m), 1, [4]);
  // carried items (right hand is bone 9)
  part(0, 9, () => {
    b.cyl(-0.238, 0.075, 0.03, 0.82, 0.95, 8, mat(0xf4efe4), mat(0x3c2a20), 0.038);
    b.cyl(-0.238, 0.075, 0.037, 0.86, 0.915, 8, mat(0x9a6b45), null, 0.0385);
  }, 3, [1]);
  part(5, 0, () => {
    b.box(-0.5, 0.06, -0.28, -0.26, 0.62, 0.12, m);
    b.box(-0.4, 0.62, -0.1, -0.36, 0.95, -0.06, mat(0x4a4f55));
  }, 3, [2]);
  part(5, 9, () => {
    b.box(-0.27, 0.48, -0.16, -0.2, 0.74, 0.16, m);
    b.box(-0.245, 0.74, -0.06, -0.225, 0.83, 0.06, mat(0x3a3024));
  }, 3, [3]);
  part(0, 9, () => b.box(-0.27, 0.83, 0.03, -0.2, 0.96, 0.05, mat(0x20242a)), 3, [4]);
  part(0, 9, () => {
    b.disc(-0.24, 0.9, 0.12, 0.2, 12, mat(0x6d5846));
    b.cyl(-0.2, 0.14, 0.035, 0.9, 0.98, 8, mat(0xffffff), mat(0x4a2f20));
    b.cyl(-0.3, 0.1, 0.035, 0.9, 0.98, 8, mat(0xffffff), mat(0x4a2f20));
  }, 3, [5]);
  part(5, 0, () => b.box(-0.13, 0.98, -0.26, 0.13, 1.4, -0.1, m), 3, [6]);
  return b;
}

/** Low-detail walker for the city map. Same slots and bones as the full figure. */
export function walkerMesh(b = new MeshBuilder()): MeshBuilder {
  const m = mat(W);
  const part = (slot: number, bone: number, fn: () => void) => {
    b.slot = slot;
    b.bone = bone;
    fn();
    b.slot = b.bone = 0;
  };
  for (const s of [1, -1]) {
    part(4, s === 1 ? 2 : 3, () => b.cbox(0.1 * s, 0.04, 0, 0.17, 0.9, 0.19, m, { skip: 't' }));
    part(3, s === 1 ? 6 : 7, () => b.cbox(0.27 * s, 0.86, 0, 0.12, 0.58, 0.14, m, {}));
  }
  part(3, 0, () => b.lathe(0, 0, [[0.18, 0.86], [0.21, 1.34], [0.06, 1.48]], 6, m, { sz: 0.7 }));
  part(1, 1, () => b.blob(0, 1.64, 0, 0.12, 0.14, 0.12, 6, 4, m));
  part(2, 1, () => b.blob(0, 1.7, -0.03, 0.13, 0.12, 0.13, 6, 4, m));
  return b;
}

/** Trees. Slot 6 takes the seasonal leaf colour. */
export function treeMesh(kind: 'round' | 'tall' | 'pine' | 'bush', b = new MeshBuilder()): MeshBuilder {
  const leaf = (fn: () => void) => {
    b.slot = 6;
    fn();
    b.slot = 0;
  };
  const trunk = mat(0x7a5a43);
  if (kind === 'round') {
    b.cyl(0, 0, 0.26, 0, 2.6, 6, trunk, null, 0.17);
    leaf(() => {
      b.blob(0, 4.1, 0, 1.95, 1.75, 1.95, 7, 5, mat(0xf2f2f2));
      b.blob(0.75, 4.9, 0.45, 1.25, 1.15, 1.25, 6, 4, mat(0xffffff));
      b.blob(-0.8, 4.6, -0.35, 1.2, 1.1, 1.2, 6, 4, mat(0xe2e2e2));
    });
  } else if (kind === 'tall') {
    b.cyl(0, 0, 0.24, 0, 2.4, 6, trunk, null, 0.16);
    leaf(() => {
      b.blob(0, 4.6, 0, 1.3, 2.6, 1.3, 7, 6, mat(0xf4f4f4));
      b.blob(0.35, 5.7, 0.2, 0.95, 1.6, 0.95, 6, 4, mat(0xffffff));
    });
  } else if (kind === 'pine') {
    b.cyl(0, 0, 0.22, 0, 1.4, 6, trunk, null);
    const g = [0x3f6d4c, 0x477a55, 0x4f865d];
    for (let i = 0; i < 3; i++) {
      b.lathe(0, 0, [[1.7 - i * 0.42, 1.1 + i * 1.45], [0.001, 3.4 + i * 1.45]], 8, mat(g[i]));
    }
  } else {
    leaf(() => {
      b.blob(0, 0.45, 0, 0.75, 0.6, 0.75, 7, 4, mat(0xeeeeee));
      b.blob(0.5, 0.4, 0.25, 0.5, 0.45, 0.5, 6, 4, mat(0xffffff));
    });
  }
  return b;
}

/** Trees for a view from high above. */
export function farTree(kind: 'round' | 'tall' | 'pine' | 'bush', b = new MeshBuilder()): MeshBuilder {
  const trunk = mat(0x7a5a43);
  const leaf = (fn: () => void) => {
    b.slot = 6;
    fn();
    b.slot = 0;
  };
  if (kind === 'round') {
    b.cyl(0, 0, 0.24, 0, 2.6, 3, trunk, null);
    leaf(() => {
      b.blob(0, 4.15, 0, 2.05, 1.85, 2.05, 6, 4, mat(0xf0f0f0));
      b.blob(0.5, 5.0, 0.3, 1.3, 1.1, 1.3, 5, 3, mat(0xffffff));
    });
  } else if (kind === 'tall') {
    b.cyl(0, 0, 0.22, 0, 2.4, 3, trunk, null);
    leaf(() => b.blob(0.08, 4.8, 0.05, 1.35, 2.7, 1.35, 6, 4, mat(0xf6f6f6)));
  } else if (kind === 'pine') {
    b.lathe(0, 0, [[1.7, 1.1], [0.001, 6.3]], 6, mat(0x477a55));
  } else {
    leaf(() => b.blob(0.1, 0.45, 0.05, 0.85, 0.6, 0.8, 5, 3, mat(0xf4f4f4)));
  }
  return b;
}

/** Airliner facing +z, 36 long. Slot 1 = livery colour, slot 2 = second colour. */
export function planeMesh(kind: 'narrow' | 'wide' | 'prop' = 'narrow', b = new MeshBuilder()): MeshBuilder {
  const L = kind === 'wide' ? 26 : kind === 'prop' ? 11.5 : 18;
  const R = kind === 'wide' ? 2.7 : kind === 'prop' ? 1.35 : 1.85;
  const white = mat(0xf4f5f3);
  const y = R + (kind === 'prop' ? 0.9 : 1.6);
  b.push().translate(0, y, 0).rotX(Math.PI / 2);
  // fuselage along +z after rotation (lathe y axis becomes z)
  b.lathe(
    0,
    0,
    [
      [0.001, -L], [R * 0.34, -L + 0.5], [R * 0.72, -L * 0.72], [R, -L * 0.42], [R, L * 0.68], [R * 0.86, L * 0.82], [R * 0.52, L * 0.94], [0.001, L],
    ],
    14,
    white,
  );
  b.pop();
  // windows and livery stripe
  const winY = y + R * 0.22;
  for (const s of [-1, 1]) {
    const x = s * (R * 0.985);
    for (let z = -L * 0.4; z < L * 0.66; z += 1.05) {
      b.box(x - 0.03, winY, z, x + 0.03, winY + 0.42, z + 0.5, mat(0x3a4b57), { skip: 'tb' });
    }
    b.slot = 1;
    b.box(x * 1.004 - 0.02, winY - 0.62, -L * 0.41, x * 1.004 + 0.02, winY - 0.34, L * 0.67, mat(W), { skip: 'tb' });
    b.slot = 0;
  }
  b.box(-R * 0.5, y + R * 0.3, L * 0.855, R * 0.5, y + R * 0.62, L * 0.9, mat(0x26323b));
  // wings
  const wy = y - R * 0.45;
  const span = kind === 'wide' ? 25 : kind === 'prop' ? 13 : 17;
  for (const s of [-1, 1]) {
    const swept = kind === 'prop' ? 0.5 : 7.5;
    const root = kind === 'wide' ? 8 : kind === 'prop' ? 2.6 : 5.6;
    const tip = kind === 'prop' ? 1.5 : 1.7;
    const z0 = L * 0.12;
    const a: P2[] = [
      [s * R * 0.6, z0],
      [s * span, z0 - swept],
      [s * span, z0 - swept - tip],
      [s * R * 0.6, z0 - root],
    ];
    const lift = kind === 'prop' ? 1.9 : 0;
    b.extrude(a, wy + lift, wy + lift + 0.28, mat(0xdfe3e4), { top: mat(0xe9ecec) });
    if (kind !== 'prop') {
      b.slot = 1;
      b.extrude([[s * (span - 0.12), z0 - swept], [s * (span + 0.16), z0 - swept - 0.4], [s * (span + 0.16), z0 - swept - tip], [s * (span - 0.12), z0 - swept - tip]], wy + 0.2, wy + 1.9, mat(W));
      b.slot = 0;
    }
    // engines
    const ex = kind === 'wide' ? 8.6 : kind === 'prop' ? 4.2 : 5.9;
    const er = kind === 'wide' ? 1.5 : kind === 'prop' ? 0.55 : 1.02;
    const ez = z0 - (kind === 'prop' ? 0.2 : swept * 0.28);
    const eyc = wy + lift - (kind === 'prop' ? 0.1 : er * 0.95);
    b.push().translate(s * ex, eyc, ez).rotX(Math.PI / 2);
    b.slot = 1;
    b.lathe(0, 0, [[er * 0.62, -er * 2.1], [er, -er * 0.6], [er, er * 1.5], [er * 0.9, er * 1.75]], 10, mat(W));
    b.slot = 0;
    b.disc(0, er * 1.7, 0, er * 0.88, 10, mat(0x2a3036));
    b.pop();
    // stabilisers
    const st = kind === 'wide' ? 8.5 : kind === 'prop' ? 4 : 6.2;
    const ty = kind === 'prop' ? y + R + 3.0 : y + R * 0.35;
    b.extrude([[s * 0.2, -L + 4.2], [s * st, -L + 1.5], [s * st, -L + 0.4], [s * 0.2, -L + 1]], ty, ty + 0.2, mat(0xe3e6e6));
    // gear
    b.cbox(s * R * 0.9, 0, -1.2, 0.35, y - R * 0.6, 0.35, mat(0x8b9196));
    b.cbox(s * R * 0.9, 0, -1.2, 0.7, 0.9, 1.5, mat(0x1f2225));
  }
  b.cbox(0, 0, L * 0.74, 0.3, y - R * 0.6, 0.3, mat(0x8b9196));
  b.cbox(0, 0, L * 0.74, 0.5, 0.7, 0.9, mat(0x1f2225));
  // fin
  b.slot = 1;
  const fh = kind === 'wide' ? 8.6 : kind === 'prop' ? 4.2 : 6.6;
  slabX(b, [[-L + 5.6, y + R * 0.7], [-L + 0.4, y + R * 0.55], [-L - 0.5, y + R + fh], [-L + 1.7, y + R + fh]], -0.16, 0.16, mat(W));
  b.slot = 2;
  slabX(b, [[-L + 3.7, y + R * 0.9 + fh * 0.32], [-L + 0.3, y + R * 0.9 + fh * 0.32], [-L + 0.05, y + R * 0.9 + fh * 0.55], [-L + 2.95, y + R * 0.9 + fh * 0.55]], -0.18, 0.18, mat(W));
  b.slot = 0;
  return b;
}

export function boatMesh(kind: 'ferry' | 'sail' | 'tug', b = new MeshBuilder()): MeshBuilder {
  if (kind === 'ferry') {
    const hull: P2[] = [[-3.6, -14], [3.6, -14], [4.4, -9], [4.4, 9], [3.0, 14], [0, 16.5], [-3.0, 14], [-4.4, 9], [-4.4, -9]];
    b.slot = 1;
    b.extrude(hull, -0.4, 2.2, mat(W), { top: mat(0xd8d2c2) });
    b.slot = 0;
    b.box(-3.7, 2.2, -11, 3.7, 4.9, 10, mat(0xf2efe6));
    b.box(-3.75, 2.9, -10.4, 3.75, 4.1, 9.4, mat(0x31424d), { skip: 'tb' });
    b.box(-3.1, 4.9, -9, 3.1, 7.2, 8, mat(0xf7f5ee));
    b.box(-3.15, 5.4, -8.4, 3.15, 6.5, 7.4, mat(0x31424d), { skip: 'tb' });
    b.box(-1.9, 7.2, 3.2, 1.9, 9, 6.6, mat(0xffffff));
    b.box(-1.95, 7.8, 3.6, 1.95, 8.6, 6.65, mat(0x26323b), { skip: 'tb' });
    b.slot = 1;
    b.cyl(0, -3, 1.0, 7.2, 10.4, 10, mat(W), mat(0x2a2d31));
    b.slot = 0;
  } else if (kind === 'sail') {
    b.extrude([[-0.8, -2.6], [0.8, -2.6], [1, 0], [0, 3.4], [-1, 0]], 0, 0.7, mat(0xffffff), { top: mat(0xc99a6a) });
    b.cyl(0, 0.3, 0.07, 0.7, 8.4, 5, mat(0xd8dcdf), null);
    b.tri2([0, 1.3, 0.2], [0, 1.3, -2.7], [0, 8.2, 0.25], mat(0xfdfdfb));
    b.slot = 1;
    b.tri2([0, 1.2, 0.6], [0, 7.2, 0.4], [0, 1.2, 3.1], mat(W));
    b.slot = 0;
  } else {
    b.slot = 1;
    b.extrude([[-2, -4.6], [2, -4.6], [2.3, 1], [0, 5.2], [-2.3, 1]], -0.2, 1.5, mat(W), { top: mat(0xb7b0a2) });
    b.slot = 0;
    b.box(-1.4, 1.5, -2, 1.4, 3.6, 1.4, mat(0xf3f1ea));
    b.box(-1.45, 2.5, -1.6, 1.45, 3.2, 1.45, mat(0x31424d), { skip: 'tb' });
    b.cyl(0, -3, 0.5, 1.5, 4.4, 8, mat(0x2d3338), mat(0x15181a));
  }
  return b;
}

export const SKIN = [0xf3cfb3, 0xe8b996, 0xd9a07a, 0xb97b56, 0x8d5a3c, 0x6b4229, 0xf0c5a8, 0xc98c63];
export const HAIR = [0x2a211c, 0x46301f, 0x6d4a2d, 0xa9713c, 0xd9b36a, 0x8e3b22, 0x9b9a98, 0xd8d6d2, 0x1c1c22];
export const TOPS = [0x33475b, 0x9b3f3a, 0xe7e2d6, 0x4d7a6d, 0xd9a441, 0x6b5b86, 0x2c2f36, 0xb9c4c9, 0xc96f4a, 0x7f93a6, 0x3f6f9c, 0xe9c9c0, 0x59636b, 0x91a35b];
export const BOTTOMS = [0x2f3b4c, 0x41464d, 0x6a5b4b, 0x8c8577, 0x24262b, 0x4f6785, 0xb7aa92];
export const SHOES = [0x26221f, 0x6e4a33, 0xe9e6df, 0x3b3f45, 0xa6432f];
export const CARS = [0xe8e9e7, 0x2d3136, 0x7d858b, 0xb8332f, 0x2f5f8f, 0xc7ccce, 0x3f5d4b, 0xd8c9a8, 0x6b2f33, 0x54606b, 0x8fb0bf, 0xe08f3c];
