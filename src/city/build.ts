/** Turns the street grid into geometry: roads, blocks, parks, rivers, airport, plus lanes for traffic. */
import { type Mat, MeshBuilder, mat, PAT, type P2, shade } from '../gfx/mesh';
import { building, church, FL, flatRoof, GF, house, insetPoly, mast, pick, polyBuilding, type Rng, ri, rngFrom, rr, shopBase, type Style, walls } from '../gfx/models/buildings';
import * as LM from '../gfx/models/landmarks';
import {
  AH, type AreaId, areaOf, areaOfB, AV, BAV, blockRect, blockRectB, BW, bwX, cutByBroadway, hasBlock, hasBlockB, PV, SH, SITES, SPECIAL, ST,
} from './grid';

export interface BuildingInfo {
  id: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  h: number;
}
export interface Tree {
  x: number;
  y: number;
  z: number;
  k: 0 | 1 | 2 | 3;
  s: number;
  a: number;
  b: number;
}
export interface Parked {
  x: number;
  z: number;
  yaw: number;
  k: number;
  c: number;
}
export interface Loop {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  busy: number;
}
export interface Lane {
  /** x,y,z per point */
  p: number[];
  s: number[];
  len: number;
  axis: 0 | 1;
  speed: number;
  /** positions where a signal can stop the car */
  stops: { s: number; node: number }[];
  links: { s: number; to: number; ts: number; node: number }[];
  taxi: number;
}
export interface Node {
  x: number;
  z: number;
  phase: number;
}
export interface Chunk {
  b: MeshBuilder;
  box: [number, number, number, number, number, number];
}
export interface CityData {
  chunks: Chunk[];
  water: MeshBuilder;
  buildings: BuildingInfo[];
  trees: Tree[];
  parked: Parked[];
  loops: Loop[];
  lanes: Lane[];
  nodes: Node[];
  /** building id behind each site, when it is an existing building */
  siteBuilding: Record<string, number>;
  siteTop: Record<string, number>;
  lamps: { x: number; y: number; z: number }[];
}

const ASPHALT = 0x7b7e82;
const MARK = 0xf4f3ee;
const PAVE = 0xdcd6ca;
const CH = 150;
const OX = -750;
const OZ = -1100;

const sm = (pts: P2[], n = 2): P2[] => {
  let p = pts;
  for (let k = 0; k < n; k++) {
    const o: P2[] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      const b = p[(i + 1) % p.length];
      o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = o;
  }
  return p;
};
export function roundRect(x0: number, z0: number, x1: number, z1: number, r: number, n = 3): P2[] {
  const o: P2[] = [];
  const c: [number, number, number][] = [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]];
  for (const [x, z, q] of c) for (let i = 0; i <= n; i++) {
    const a = ((q + i / n) * Math.PI) / 2;
    o.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
  }
  return o;
}
/** Keep the part of a convex outline where f(p) <= 0. */
function clip(p: P2[], f: (q: P2) => number): P2[] {
  const o: P2[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    const fa = f(a);
    const fb = f(b);
    if (fa <= 0) o.push(a);
    if (fa * fb < 0) {
      const t = fa / (fa - fb);
      o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return o;
}
const areaPoly = (p: P2[]) => {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i][0] * q[1] - q[0] * p[i][1];
  }
  return Math.abs(a) / 2;
};

const STYLES: Record<AreaId, [Style, number, number, number][]> = {
  // style, weight, min floors, max floors
  harlem: [['walkup', 5, 4, 6], ['brownstone', 4, 3, 4], ['prewar', 1.5, 6, 8], ['church', 0.5, 1, 1]],
  uws: [['brownstone', 4, 3, 4], ['prewar', 4, 7, 11], ['walkup', 1, 5, 6]],
  ues: [['prewar', 5, 7, 12], ['brownstone', 3, 3, 4], ['condo', 1, 12, 16], ['church', 0.3, 1, 1]],
  hells: [['walkup', 5, 4, 6], ['warehouse', 1.5, 2, 3], ['condo', 1.2, 9, 14], ['loft', 1, 5, 7]],
  times: [['slab', 3, 11, 20], ['glass', 3, 13, 24], ['deco', 2, 11, 18]],
  midtown: [['slab', 4, 13, 27], ['glass', 4, 15, 31], ['deco', 2.6, 14, 25], ['prewar', 0.8, 9, 12]],
  hudson: [['glass', 6, 18, 32], ['condo', 1.5, 13, 18]],
  chelsea: [['loft', 4, 4, 7], ['walkup', 3, 4, 5], ['warehouse', 1.5, 2, 3], ['condo', 1.2, 8, 12]],
  flatiron: [['loft', 4, 6, 8], ['prewar', 2.5, 8, 11], ['deco', 1.4, 10, 14], ['walkup', 1, 5, 6]],
  village: [['brownstone', 4, 3, 4], ['walkup', 4, 4, 5], ['loft', 1, 4, 6], ['church', 0.4, 1, 1]],
  evillage: [['walkup', 7, 4, 6], ['brownstone', 1, 3, 4], ['prewar', 0.7, 6, 7]],
  soho: [['loft', 8, 4, 6], ['walkup', 1.5, 4, 5]],
  les: [['walkup', 6, 4, 6], ['prewar', 1.6, 8, 11], ['warehouse', 0.6, 2, 2]],
  tribeca: [['loft', 6, 5, 8], ['glass', 1.4, 11, 17], ['warehouse', 1, 3, 3]],
  fidi: [['slab', 4, 16, 28], ['glass', 4, 18, 33], ['deco', 3.5, 16, 28]],
  lic: [['warehouse', 3, 1, 3], ['walkup', 3, 3, 4], ['glass', 2, 12, 22], ['condo', 1.4, 9, 14], ['house', 2, 2, 2]],
  willy: [['warehouse', 3, 1, 3], ['walkup', 5, 3, 4], ['condo', 1.3, 7, 12], ['loft', 1.5, 4, 5], ['house', 1.5, 2, 2]],
  dumbo: [['brownstone', 4, 3, 4], ['loft', 2.4, 4, 6], ['walkup', 2.5, 3, 5], ['slab', 1, 9, 16], ['glass', 1, 11, 19]],
  jfk: [['warehouse', 1, 1, 1]],
};
const TALL: Style[] = ['slab', 'glass', 'deco', 'condo', 'prewar'];
function chooseStyle(a: AreaId, r: Rng, not: Style[] = [], only?: Style[]): [Style, number] {
  let L = STYLES[a].filter((s) => !not.includes(s[0]) && (!only || only.includes(s[0])));
  if (!L.length) L = STYLES[a];
  const t = L.reduce((s, x) => s + x[1], 0);
  let k = r() * t;
  for (const s of L) {
    k -= s[1];
    if (k <= 0) return [s[0], ri(r, s[2], s[3])];
  }
  return [L[0][0], L[0][2]];
}
export function floorsToHeight(s: Style, f: number): number {
  if (s === 'house') return 9.6;
  if (s === 'church') return 29;
  if (s === 'warehouse') return 3 + f * 4.2;
  if (s === 'brownstone') return 17;
  if (s === 'loft') return GF + (f - 1) * 4 + 2;
  return GF + f * FL + 2;
}

export function* buildCity(): Generator<number, CityData> {
  const map = new Map<string, Chunk>();
  const chunk = (x: number, z: number): MeshBuilder => {
    const k = `${Math.floor((x - OX) / CH)},${Math.floor((z - OZ) / CH)}`;
    let c = map.get(k);
    if (!c) {
      c = { b: new MeshBuilder(), box: [0, 0, 0, 0, 0, 0] };
      map.set(k, c);
    }
    c.b.bld = cur;
    return c.b;
  };
  let cur = 0;
  let ids = 1;
  const buildings: BuildingInfo[] = [];
  const trees: Tree[] = [];
  const parked: Parked[] = [];
  const loops: Loop[] = [];
  const lamps: { x: number; y: number; z: number }[] = [];
  const siteBuilding: Record<string, number> = {};
  const siteTop: Record<string, number> = {};
  const R = rngFrom(20270104);

  const put = (x0: number, z0: number, x1: number, z1: number, h: number, fn: (b: MeshBuilder) => void): number => {
    const id = ids++;
    cur = id;
    const b = chunk((x0 + x1) / 2, (z0 + z1) / 2);
    fn(b);
    cur = 0;
    b.bld = 0;
    buildings.push({ id, x0, z0, x1, z1, h });
    return id;
  };
  const tree = (x: number, z: number, k: 0 | 1 | 2 | 3 = 0, s = 0.75, y = 0.3) => trees.push({ x, y, z, k, s: s * rr(R, 0.82, 1.18), a: R(), b: R() });
  const flat = (x: number, z: number) => {
    const b = chunk(x, z);
    b.bld = 0;
    return b;
  };

  // ---------- water and land ----------
  const water = new MeshBuilder();
  water.quad([-2600, -1.1, 3000], [3000, -1.1, 3000], [3000, -1.1, -2600], [-2600, -1.1, -2600], mat(0x2aa0bc, { pat: PAT.WATER, fx: 0 }));
  const land = (pts: P2[], c: number, o: { smooth?: number; pat?: number; seed?: number; edge?: number } = {}) => {
    const p = o.smooth ? sm(pts, o.smooth) : pts;
    water.poly(insetPoly(p, -7), -1.04, mat(0, { pat: PAT.WATER, fx: 0.2 }));
    water.poly(insetPoly(p, -2.6), -0.98, mat(0, { pat: PAT.WATER, fx: 0.78 }));
    water.extrude(p, -1.1, 0, mat(o.edge ?? 0xd9cdb2), { top: mat(c, { pat: o.pat ?? PAT.FLAT, fx: 0, seed: o.seed ?? 1 }) });
    return p;
  };
  const GR = 0xa9cf62;
  // Manhattan
  land([[-15, -578], [-15, 508], [48, 514], [58, 606], [92, 652], [170, 676], [250, 662], [300, 614], [376, 556], [382, 500], [380, -90], [402, -78], [404, 34], [380, 46], [378, -540], [352, -590], [40, -596]], 0xcfc9bc, { smooth: 2 });
  // Brooklyn and Queens
  land([[505, -470], [505, -250], [500, -120], [506, 40], [498, 180], [506, 330], [502, 470], [512, 508], [566, 520], [580, 700], [600, 830], [760, 846], [900, 906], [1100, 930], [2600, 1100], [2600, -1700], [700, -1700], [640, -560], [540, -520]], GR, { smooth: 2, pat: PAT.GRASS, seed: 4 });
  // The Bronx
  land([[-60, -1700], [-40, -640], [0, -622], [340, -618], [400, -600], [470, -560], [560, -640], [600, -1700]], GR, { smooth: 2, pat: PAT.GRASS, seed: 9 });
  // New Jersey
  land([[-1800, -1700], [-190, -1700], [-186, -500], [-196, -300], [-184, -40], [-192, 220], [-182, 420], [-204, 560], [-260, 700], [-300, 1000], [-420, 1700], [-1800, 1900]], GR, { smooth: 2, pat: PAT.GRASS, seed: 14 });
  // Liberty Island, Ellis Island and Governors Island
  const lib = land([[-100, 722], [-84, 694], [-52, 690], [-30, 708], [-34, 734], [-62, 748], [-90, 744]], GR, { smooth: 2, pat: PAT.GRASS, seed: 3 });
  land([[-150, 640], [-150, 606], [-112, 604], [-108, 640]], 0xcfc9bc, { smooth: 1 });
  land([[330, 706], [362, 690], [402, 704], [412, 742], [384, 772], [344, 762], [326, 736]], GR, { smooth: 2, pat: PAT.GRASS, seed: 8 });
  yield 0.03;

  put(-80, 702, -48, 734, 52, (b) => {
    b.push().translate(0, 0.1, 0);
    LM.statueOfLiberty(b, -64, 718);
    b.pop();
  });
  for (const p of insetPoly(lib, 5)) if (R() < 0.7) tree(p[0], p[1], 0, 0.7, 0);
  put(-146, 612, -116, 630, 16, (b) => {
    walls(b, -146, 612, -116, 630, 0, 9, mat(0xb0624e, { pat: PAT.ARCH, c2: 0x53626c, cw: 5, ch: 9, fx: 0.6, fy: 0.7, lit: 0.6 }));
    b.hip(-147, 611, -115, 631, 9, 4, 7, 7, mat(0x8a4a3e));
    for (const [i, j] of [[-144, 614], [-118, 614], [-144, 628], [-118, 628]]) b.lathe(i, j, [[2.2, 0], [2.2, 13], [2.5, 13.4], [1.6, 15.6], [0.1, 18]], 8, mat(0x74a894));
  });
  put(356, 716, 386, 744, 9, (b) => {
    b.cyl(371, 730, 15, 0, 7, 22, mat(0xb5654c, { pat: PAT.ARCH, c2: 0x3f4a50, cw: 4.4, ch: 7, fx: 0.34, fy: 0.4 }), mat(0x9bbf66));
    b.cyl(371, 730, 9, 7, 7.05, 18, mat(0xcfc9bc), mat(0xcfc9bc));
  });
  for (let i = 0; i < 26; i++) {
    const a = R() * 6.28;
    const d = rr(R, 20, 34);
    tree(370 + Math.cos(a) * d, 731 + Math.sin(a) * d * 0.86, 0, 0.8, 0);
  }

  // ---------- roads ----------
  const asphalt = (x0: number, z0: number, x1: number, z1: number, y = 0.02) => {
    // split long strips across chunks so that culling stays effective
    const nx = Math.max(1, Math.ceil((x1 - x0) / CH));
    const nz = Math.max(1, Math.ceil((z1 - z0) / CH));
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        const a = x0 + ((x1 - x0) * i) / nx;
        const c = x0 + ((x1 - x0) * (i + 1)) / nx;
        const d = z0 + ((z1 - z0) * k) / nz;
        const e = z0 + ((z1 - z0) * (k + 1)) / nz;
        flat((a + c) / 2, (d + e) / 2).quad([a, y, e], [c, y, e], [c, y, d], [a, y, d], mat(ASPHALT, { pat: PAT.ROAD, cw: 250, ch: 250, fx: 0, c2: ASPHALT }));
      }
  };
  const strip = (ax: number, az: number, bx: number, bz: number, w: number, avenue: boolean, y = 0.05) => {
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 2) return;
    const dx = (bx - ax) / L;
    const dz = (bz - az) / L;
    const h = w / 2;
    flat((ax + bx) / 2, (az + bz) / 2).quad(
      [ax - dz * h, y, az + dx * h],
      [bx - dz * h, y, bz + dx * h],
      [bx + dz * h, y, bz - dx * h],
      [ax + dz * h, y, az - dx * h],
      mat(ASPHALT, { pat: PAT.ROAD, c2: MARK, cw: 6.4, ch: w, fx: avenue ? 0.9 : 0.4 }),
      L,
      w,
    );
  };
  const zebraX = (cx: number, z: number, w: number) => flat(cx, z).quad([cx - w / 2, 0.06, z + 1.2], [cx + w / 2, 0.06, z + 1.2], [cx + w / 2, 0.06, z - 1.2], [cx - w / 2, 0.06, z - 1.2], mat(ASPHALT, { pat: PAT.ZEBRA, c2: MARK, cw: 1.45 }));
  const zebraZ = (x: number, cz: number, w: number) => flat(x, cz).quad([x - 1.2, 0.06, cz - w / 2], [x - 1.2, 0.06, cz + w / 2], [x + 1.2, 0.06, cz + w / 2], [x + 1.2, 0.06, cz - w / 2], mat(ASPHALT, { pat: PAT.ZEBRA, c2: MARK, cw: 1.45 }));

  const nodes: Node[] = [];
  const nodeAt = (x: number, z: number): number => {
    const i = nodes.findIndex((n) => Math.abs(n.x - x) < 3 && Math.abs(n.z - z) < 3);
    if (i >= 0) return i;
    nodes.push({ x, z, phase: (((z + 2000) * 0.021) % 1) });
    return nodes.length - 1;
  };
  interface Road {
    axis: 0 | 1;
    c: number;
    a: number;
    b: number;
    /** crossing roads along the way */
    x: number[];
    lanes: number[];
    speed: number;
    y?: (t: number) => number;
    taxi: number;
  }
  const roads: Road[] = [];
  const AVR: [number, number, number][] = [[0, 0, 20], [1, 0, 23], [2, 0, 2], [2, 7, 23], [3, 0, 23], [4, 0, 23], [5, 0, 22]];
  for (const [i, j0, j1] of AVR) roads.push({ axis: 1, c: AV[i], a: ST(j0), b: ST(j1), x: [], lanes: [-5.3, -2.1, 2.1, 5.3], speed: rr(R, 13, 16), taxi: 0.34 });
  const stRange: [number, number, number][] = [];
  for (let j = 0; j <= 23; j++) {
    if (j >= 3 && j <= 6) stRange.push([j, AV[0], AV[1]], [j, AV[3], AV[5]]);
    else if (j === 23) stRange.push([j, AV[1], AV[4]]);
    else if (j === 22) stRange.push([j, AV[1], AV[5]]);
    else stRange.push([j, AV[0], AV[5]]);
  }
  const BR: Record<number, { x0: number; x1: number; deck: number; ramp: number }> = {
    7: { x0: 362, x1: 521, deck: 13, ramp: 46 },
    17: { x0: 362, x1: 521, deck: 12, ramp: 46 },
    19: { x0: 362, x1: 521, deck: 12, ramp: 46 },
    20: { x0: 362, x1: 521, deck: 12, ramp: 46 },
  };
  for (const [j, a, c] of stRange) {
    const br = c === AV[5] ? BR[j] : undefined;
    roads.push({ axis: 0, c: ST(j), a, b: br ? BAV[5] : c, x: [], lanes: [-2.3, 2.3], speed: rr(R, 9, 11.5), y: br ? (t) => LM.bridgeHeight(t, br.x0, br.x1, br.ramp, br.deck) - 0.06 : undefined, taxi: 0.24 });
  }
  for (let k = 0; k <= 5; k++) roads.push({ axis: 1, c: BAV[k], a: ST(3), b: k === 4 ? 596 : ST(20), x: [], lanes: [-2.1, 2.1], speed: rr(R, 10, 12), taxi: 0.14 });
  for (let j = 3; j <= 20; j++) if (!BR[j]) roads.push({ axis: 0, c: ST(j), a: BAV[0], b: BAV[5], x: [], lanes: [-2.3, 2.3], speed: rr(R, 9, 11), taxi: 0.12 });
  // New Jersey shore road
  roads.push({ axis: 1, c: -222, a: -900, b: 520, x: [], lanes: [-2.1, 2.1], speed: 15, taxi: 0.02 });

  for (const r of roads) for (const q of roads) if (r.axis !== q.axis && q.c >= r.a - 1 && q.c <= r.b + 1 && r.c >= q.a - 1 && r.c <= q.b + 1) r.x.push(q.c);
  for (const r of roads) r.x.sort((a, b) => a - b);
  const hw = (r: Road) => (r.lanes.length > 2 ? AH : SH);
  for (const r of roads) {
    const w = hw(r) * 2;
    const br = r.y ? Object.values(BR)[0] : null;
    const pieces: [number, number][] = br ? [[r.a - AH, br.x0], [br.x1, r.b + AH]] : [[r.a - (r.x.length ? SH : 0), r.b + (r.x.length ? SH : 0)]];
    for (const [a, c] of pieces) r.axis ? asphalt(r.c - w / 2, a, r.c + w / 2, c) : asphalt(a, r.c - w / 2, c, r.c + w / 2);
    const cross = r.x;
    const other = r.axis ? SH : AH;
    const seg = [r.a, ...cross.filter((t) => t > r.a + 1 && t < r.b - 1), r.b];
    for (let i = 0; i < seg.length - 1; i++) {
      let a = seg[i] + (cross.some((t) => Math.abs(t - seg[i]) < 1) ? other + 3 : 0);
      let c = seg[i + 1] - (cross.some((t) => Math.abs(t - seg[i + 1]) < 1) ? other + 3 : 0);
      if (br && a < br.x0 && c > br.x1) {
        if (r.axis === 0) {
          strip(a, r.c, br.x0, r.c, w, false);
          strip(br.x1, r.c, c, r.c, w, false);
        }
        continue;
      }
      if (c - a > 160) {
        for (let t = a; t < c; t += 128) r.axis ? strip(r.c, t, r.c, Math.min(c, t + 128), w, r.lanes.length > 2) : strip(t, r.c, Math.min(c, t + 128), r.c, w, false);
        a = c;
        c = a;
      }
      if (r.axis) strip(r.c, a, r.c, c, w, r.lanes.length > 2);
      else strip(a, r.c, c, r.c, w, false);
    }
  }
  for (const r of roads)
    if (r.axis === 1)
      for (const z of r.x) {
        const q = roads.find((s) => s.axis === 0 && s.c === z && r.c >= s.a - 1 && r.c <= s.b + 1);
        if (!q) continue;
        const w = hw(r) * 2;
        if (z > r.a + 1) zebraX(r.c, z - SH - 1.5, w - 0.8);
        if (z < r.b - 1) zebraX(r.c, z + SH + 1.5, w - 0.8);
        if (r.c > q.a + 1) zebraZ(r.c - w / 2 - 1.5, z, SH * 2 - 0.8);
        if (r.c < q.b - 1) zebraZ(r.c + w / 2 + 1.5, z, SH * 2 - 0.8);
      }
  // Broadway
  {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const za = BW.z0 + i * 50;
      const zb = za + 50;
      const a = za + (i === 0 ? 13 : SH + 0.5);
      const c = zb - SH - 0.5;
      const y = 0.035;
      const ax = bwX(za);
      const bx = bwX(zb);
      const L = Math.hypot(bx - ax, 50);
      const [dx, dz] = [(bx - ax) / L, 50 / L];
      const h = BW.h;
      flat((ax + bx) / 2, (za + zb) / 2).quad([ax - dz * h, y, za + dx * h], [bx - dz * h, y, zb + dx * h], [bx + dz * h, y, zb - dx * h], [ax + dz * h, y, za - dx * h], mat(ASPHALT, { pat: PAT.ROAD, cw: 250, ch: 250, fx: 0, c2: ASPHALT }));
      if (i !== 3 && i !== 7) strip(bwX(a), a, bwX(c), c, h * 2, false, 0.065);
    }
  }
  yield 0.08;

  // ---------- lanes ----------
  const lanes: Lane[] = [];
  const laneOf = new Map<Road, number[]>();
  for (const r of roads) {
    const L: number[] = [];
    for (const o of r.lanes) {
      // driving on the right: +z traffic sits at smaller x, +x traffic at larger z
      const fwd = r.axis ? o < 0 : o > 0;
      const a = r.a - (r.x.length ? 0 : 0);
      const c = r.b;
      const p: number[] = [];
      const push = (t: number) => {
        const y = 0.06 + (r.y ? r.y(t) : 0);
        if (r.axis) p.push(r.c + o, y, t);
        else p.push(t, y, r.c + o);
      };
      const T: number[] = [];
      if (r.y) {
        T.push(a);
        for (let t = 362; t <= 521; t += 5.3) T.push(t);
        T.push(c);
      } else T.push(a, c);
      if (!fwd) T.reverse();
      T.forEach(push);
      const s = [0];
      for (let i = 3; i < p.length; i += 3) s.push(s[s.length - 1] + Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]));
      const lane: Lane = { p, s, len: s[s.length - 1], axis: r.axis, speed: r.speed, stops: [], links: [], taxi: r.taxi };
      const sAt = (t: number) => {
        // arc length where the road coordinate equals t
        for (let i = 0; i < s.length - 1; i++) {
          const u = r.axis ? p[i * 3 + 2] : p[i * 3];
          const v = r.axis ? p[i * 3 + 5] : p[i * 3 + 3];
          if ((t >= Math.min(u, v) - 1e-6 && t <= Math.max(u, v) + 1e-6)) return s[i] + ((t - u) / (v - u || 1)) * (s[i + 1] - s[i]);
        }
        return -1;
      };
      for (const q of r.x) {
        const node = r.axis ? nodeAt(r.c, q) : nodeAt(q, r.c);
        const sc = sAt(q);
        const other = r.axis ? SH : AH;
        if (sc - other - 3.2 > 0) lane.stops.push({ s: sc - other - 3.2, node });
        (lane as Lane & { at?: Map<number, number> }).at ??= new Map();
        (lane as Lane & { at: Map<number, number> }).at.set(node, sc);
      }
      lane.stops.sort((x, y) => x.s - y.s);
      lanes.push(lane);
      L.push(lanes.length - 1);
    }
    laneOf.set(r, L);
  }
  // turns: right from the outer lane, left from the inner one
  type LA = Lane & { at?: Map<number, number> };
  const dir = (l: Lane): [number, number] => {
    const n = l.p.length;
    const dx = l.p[n - 3] - l.p[0];
    const dz = l.p[n - 1] - l.p[2];
    return l.axis ? [0, Math.sign(dz)] : [Math.sign(dx), 0];
  };
  lanes.forEach((a, ia) => {
    const A = (a as LA).at;
    if (!A) return;
    const da = dir(a);
    lanes.forEach((b, ib) => {
      if (b.axis === a.axis) return;
      const B = (b as LA).at;
      if (!B) return;
      const db = dir(b);
      const right = da[0] * db[1] - da[1] * db[0] > 0;
      const oa = a.axis ? Math.abs(a.p[0] - nodesX(a, nodes, A)) : 9;
      const ob = b.axis ? Math.abs(b.p[0] - nodesX(b, nodes, B)) : 9;
      if (oa < 9 && (right ? oa < 4 && lanes.length > 0 && hasOuter(a) : oa > 4)) return;
      if (ob < 9 && (right ? ob < 4 && hasOuter(b) : ob > 4)) return;
      for (const [n, s] of A) {
        const t = B.get(n);
        if (t === undefined) continue;
        const r0 = right ? 7.5 : 8.5;
        if (s - r0 < 0 || t + r0 > b.len) continue;
        a.links.push({ s: s - r0, to: ib, ts: t + r0, node: n });
      }
    });
    a.links.sort((x, y) => x.s - y.s);
    void ia;
  });
  function nodesX(l: Lane, N: Node[], m: Map<number, number>) {
    const k = m.keys().next().value as number;
    return l.axis ? N[k].x : N[k].z;
  }
  function hasOuter(l: Lane) {
    return l.taxi > 0.3;
  }
  // Broadway runs one way downtown
  for (const o of [-2.4, 2.4]) {
    const dx = BW.k / Math.hypot(BW.k, 1);
    const dz = 1 / Math.hypot(BW.k, 1);
    const P = (z: number): [number, number, number] => [bwX(z) - dz * o, 0.08, z + dx * o];
    const a = P(BW.z0 + 14);
    const c = P(BW.z1 - 4);
    const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
    const lane: Lane = { p: [...a, ...c], s: [0, len], len, axis: 1, speed: 10.5, stops: [], links: [], taxi: 0.5 };
    for (let j = 8; j <= 15; j++) {
      const z = ST(j);
      const sc = ((z - a[2]) / (c[2] - a[2])) * len;
      const node = nodeAt(j === 11 ? AV[2] : j === 15 ? AV[3] : bwX(z), z);
      lane.stops.push({ s: sc - SH - 3.4, node });
      if (j !== 11 && j !== 15)
        for (const q of lanes) {
          if (q.axis !== 0) continue;
          if (Math.abs(q.p[2] - z) > 4 || Math.min(q.p[0], q.p[q.p.length - 3]) > bwX(z) || Math.max(q.p[0], q.p[q.p.length - 3]) < bwX(z)) continue;
          const f = q.p[0] < q.p[q.p.length - 3];
          const s = f ? bwX(z) - q.p[0] : q.p[0] - bwX(z);
          if (!q.stops.some((e) => Math.abs(e.s - (s - 10)) < 8)) q.stops.push({ s: s - 10, node });
          q.stops.sort((x, y) => x.s - y.s);
        }
    }
    lanes.push(lane);
  }
  yield 0.12;

  // ---------- bridges ----------
  const bridge = (z: number, h: number, fn: (b: MeshBuilder) => void) => {
    const b = flat(441, z);
    fn(b);
    void h;
  };
  bridge(ST(20), 40, (b) => LM.suspensionBridge(b, 362, 521, ST(20), { w: 13, deck: 12, tower: 38, towers: [403, 480], stone: true, c: 0x9a8468, ramp: 46 }));
  bridge(ST(19), 44, (b) => LM.suspensionBridge(b, 362, 521, ST(19), { w: 13, deck: 12, tower: 42, towers: [403, 480], c: 0x5f87a6, ramp: 46 }));
  bridge(ST(17), 44, (b) => LM.suspensionBridge(b, 362, 521, ST(17), { w: 13, deck: 12, tower: 43, towers: [401, 482], c: 0x9c8f86, ramp: 46 }));
  bridge(ST(7), 40, (b) => LM.trussBridge(b, 362, 521, ST(7), 13, 13, 46, 0xb7a78c));

  // ---------- blocks ----------
  const pave = (pts: P2[], c = PAVE, y = 0.35) => {
    let cx = 0;
    let cz = 0;
    for (const p of pts) {
      cx += p[0] / pts.length;
      cz += p[1] / pts.length;
    }
    flat(cx, cz).extrude(pts, 0, y, mat(shade(c, 0.88)), { top: mat(c, { pat: PAT.PAVEMENT, cw: 1.6, ch: 1.6 }) });
  };
  const lamp = (x: number, z: number) => {
    const b = flat(x, z);
    const m = mat(0x4b5157);
    b.cbox(x, 0.3, z, 0.2, 5.4, 0.2, m, { skip: 'tL' });
    b.cbox(x + 0.55, 5.6, z, 1.3, 0.14, 0.18, m, { skip: 'L' });
    b.cbox(x + 1, 5.42, z, 0.7, 0.18, 0.34, mat(0xffedc0, { em: 1 }), { skip: 'L', bottom: true });
    lamps.push({ x: x + 1, y: 0.4, z });
  };
  const signal = (x: number, z: number) => {
    const b = flat(x, z);
    const m = mat(0x3d4348);
    b.cbox(x, 0.3, z, 0.18, 4.6, 0.18, m, { skip: 'tL' });
    b.cbox(x, 4.2, z + 0.2, 0.5, 1.3, 0.36, mat(0xe2b13a), { skip: 'L' });
  };
  const cart = (x: number, z: number, c: number) => {
    const b = flat(x, z);
    b.cbox(x, 0.7, z, 2.2, 1.1, 1.2, mat(0xdfe3e4), { skip: 'L', top: mat(0xbfc6c9) });
    b.cbox(x, 1.0, z + 0.62, 2.2, 0.5, 0.05, mat(c), { skip: 'tL' });
    b.cbox(x, 1.8, z, 0.08, 1.7, 0.08, mat(0x8a9094), { skip: 'tL' });
    b.lathe(x, z, [[1.55, 2.9], [0.03, 3.7]], 8, mat(c, { pat: PAT.STRIPES, c2: 0xf6f3ea, cw: 1.22 }));
  };
  const subway = (x: number, z: number) => {
    const b = flat(x, z);
    const g = mat(0x2f6a4e);
    b.box(x - 2.2, 0.35, z - 1, x + 2.2, 1.45, z - 0.85, g);
    b.box(x - 2.2, 0.35, z + 0.85, x + 2.2, 1.45, z + 1, g);
    b.box(x + 2.05, 0.35, z - 1, x + 2.2, 1.45, z + 1, g);
    b.quad([x - 2.1, 0.37, z + 0.85], [x + 2.05, 0.37, z + 0.85], [x + 2.05, 0.37, z - 0.85], [x - 2.1, 0.37, z - 0.85], mat(0x2b2f33));
    for (const k of [-1, 1]) {
      b.cbox(x - 2.2, 0.35, z + k * 0.95, 0.14, 2.6, 0.14, g, { skip: 'tL' });
      b.blob(x - 2.2, 3.15, z + k * 0.95, 0.32, 0.32, 0.32, 7, 4, mat(0x8fe0a4, { em: 0.7 }));
    }
  };

  const siteAt = new Map<string, string>();
  for (const s of SITES) if (s.block) siteAt.set(`${s.kind}:${s.block.join(',')}`, s.id);

  /** Fill a rectangular block with two rows of buildings. */
  const fill = (key: string, X0: number, Z0: number, X1: number, Z1: number, area: AreaId, r: Rng, east = 0) => {
    const W = X1 - X0;
    const shop = siteAt.get(`shop:${key}`);
    const lot = siteAt.get(`lot:${key}`) ?? siteAt.get(`garage:${key}`);
    const office = siteAt.get(`office:${key}`);
    const tallArea = ['midtown', 'times', 'fidi', 'hudson'].includes(area);
    const resid = ['harlem', 'uws', 'ues', 'village', 'evillage', 'dumbo', 'willy'].includes(area);
    const dF = 15.2;
    const dB = Z1 - Z0 - dF - rr(r, 0.8, 2.4);
    const no: Style[] = east >= 3 ? ['glass', 'condo', 'slab', 'loft'] : east === 2 ? ['glass', 'slab'] : [];
    const row = (x0: number, x1: number, z0: number, z1: number, front: boolean) => {
      let x = x0;
      while (x1 - x > 6.5) {
        const left = x1 - x;
        let [s, f] = chooseStyle(area, r, no);
        const isShop = front && shop && left < 21;
        if (isShop && (s === 'brownstone' || s === 'house' || s === 'church' || s === 'warehouse')) [s, f] = chooseStyle(area, r, [...no, 'brownstone', 'house', 'church', 'warehouse']);
        if (isShop && ['house', 'church', 'warehouse', 'brownstone'].includes(s)) [s, f] = ['walkup', 4];
        if (front && TALL.includes(s)) f = Math.max(5, Math.round(f * (tallArea ? rr(r, 0.32, 0.6) : 0.72)));
        let w = s === 'house' ? 8.5 : s === 'brownstone' ? 14 + ri(r, 0, 1) * 7 : s === 'church' ? 12 : s === 'warehouse' ? 21 : TALL.includes(s) ? rr(r, 15, 21) : rr(r, 11.5, 17);
        if (left - w < 8) w = left;
        if (s === 'house' && left < 7) break;
        if (w > 26) w = left / 2;
        const id = (() => {
          const xa = x + 0.25;
          const xb = x + w - 0.25;
          if (s === 'house') {
            const n = Math.max(1, Math.round(w / 9));
            let q = 0;
            for (let i = 0; i < n; i++) {
              const a = x + (w / n) * i + 0.9;
              q = put(a, z0 + 2.5, a + w / n - 1.8, z1 - 3.4, 9.6, (b) => house(b, a, z0 + 2.5, a + w / n - 1.8, z1 - 3.4, r));
              const g = flat(a, z1);
              g.quad([x + (w / n) * i + 0.2, 0.4, z1], [x + (w / n) * (i + 1) - 0.2, 0.4, z1], [x + (w / n) * (i + 1) - 0.2, 0.4, z0], [x + (w / n) * i + 0.2, 0.4, z0], mat(GR, { pat: PAT.GRASS, fx: 0, seed: i }));
              if (r() < 0.6) tree(a + 1.2, z1 - 1.6, r() < 0.3 ? 2 : 0, 0.5, 0.35);
            }
            return q;
          }
          if (s === 'church') {
            const g = flat(x, z1);
            g.quad([x, 0.4, z1], [x + w, 0.4, z1], [x + w, 0.4, z0], [x, 0.4, z0], mat(GR, { pat: PAT.GRASS, fx: 0 }));
            tree(x + 1, z1 - 1, 0, 0.55);
            return put(xa + 1.5, z0, xb - 1.5, z1 - 1, 26, (b) => church(b, xa + 1.5, z0, xb - 1.5, z1 - 1, r));
          }
          return put(xa, z0, xb, z1, floorsToHeight(s, f), (b) => building(b, s, xa, z0, xb, z1, f, r));
        })();
        if (front && shop && x + w > x1 - 1) {
          siteBuilding[shop] = id;
          siteTop[shop] = floorsToHeight(s, f);
        }
        if (!front && office && x === x0) {
          siteBuilding[office] = id;
          siteTop[office] = floorsToHeight(s, f);
        }
        x += w;
      }
    };
    let bx0 = X0;
    if (office) {
      // a proper tower for the office floors
      const s: Style = r() < 0.55 ? 'glass' : 'slab';
      const f = tallArea ? ri(r, 20, 26) : ri(r, 9, 13);
      const id = put(X0, Z0, X0 + 22, Z0 + dB, floorsToHeight(s, f), (b) => building(b, s, X0, Z0, X0 + 22, Z0 + dB, f, r));
      siteBuilding[office] = id;
      siteTop[office] = floorsToHeight(s, f) + 2;
      bx0 = X0 + 22.6;
    }
    const plaza = tallArea && !lot && r() < 0.4;
    row(bx0, X1, Z0, Z0 + dB, false);
    let fx0 = X0;
    if (lot) {
      siteTop[lot] = 6;
      fx0 = X0 + (lot[0] === 'g' ? 25 : 21.5);
    }
    if (plaza) {
      const g = flat(fx0 + 8, Z1);
      const px1 = fx0 + Math.min(24, W * 0.5);
      g.box(fx0 + 2, 0.35, Z1 - dF + 3, px1 - 2, 0.75, Z1 - 3, mat(0xc6beb0), { top: mat(GR, { pat: PAT.GRASS, fx: 0 }), skip: 'L' });
      for (let i = 0; i < 6; i++) tree(fx0 + 4 + (i % 3) * ((px1 - fx0 - 8) / 2), Z1 - dF + 5 + Math.floor(i / 3) * 5, 0, 0.62, 0.7);
      g.box(fx0 + 2.5, 0.35, Z1 - 2.4, px1 - 2.5, 0.8, Z1 - 1.7, mat(0xa9825e), { skip: 'L' });
      fx0 = px1;
    }
    row(fx0, X1, Z1 - dF, Z1, true);
    if (resid && dB < 15 && r() < 0.5) tree(X0 + W * 0.5, Z1 - dF - 0.8, 0, 0.6, 0.3);
  };

  /** Pavement, trees, parked cars and small things around a block. */
  const dress = (X0: number, Z0: number, X1: number, Z1: number, area: AreaId, r: Rng, o: { trees?: number; busy?: number } = {}) => {
    const ox0 = X0 - PV;
    const ox1 = X1 + PV;
    const oz0 = Z0 - PV;
    const oz1 = Z1 + PV;
    const busy = o.busy ?? 0.4;
    loops.push({ x0: ox0 + 1.3, z0: oz0 + 1.3, x1: ox1 - 1.3, z1: oz1 - 1.3, busy });
    const dens = o.trees ?? 0.6;
    for (let x = ox0 + 8; x < ox1 - 7; x += 7.4) {
      if (r() < dens) tree(x, oz1 - 0.9, r() < 0.25 ? 1 : 0, 0.55);
      if (r() < dens * 0.7) tree(x + 2, oz0 + 0.9, 0, 0.55);
    }
    for (let z = oz0 + 8; z < oz1 - 7; z += 7.4) if (r() < dens) tree(ox1 - 0.9, z, r() < 0.25 ? 1 : 0, 0.55);
    lamp(ox1 - 2.2, oz1 - 0.7);
    if (r() < 0.6) lamp(ox0 + 14, oz1 - 0.7);
    signal(ox1 - 0.8, oz1 - 2.8);
    for (let x = ox0 + 9; x < ox1 - 9; x += 6) {
      if (r() < 0.62) parked.push({ x, z: oz1 + 1.2, yaw: -Math.PI / 2 + (r() < 0.12 ? Math.PI : 0), k: r() < 0.55 ? 0 : r() < 0.6 ? 2 : r() < 0.6 ? 3 : 7, c: Math.floor(r() * 12) });
      if (r() < 0.55) parked.push({ x: x + 1, z: oz0 - 1.2, yaw: Math.PI / 2, k: r() < 0.6 ? 0 : r() < 0.7 ? 2 : 7, c: Math.floor(r() * 12) });
    }
    if (r() < 0.2) subway(ox1 - 9, oz1 - 1.4);
    else if (r() < 0.3) cart(ox0 + 9 + r() * 12, oz1 - 1.6, pick(r, [0xc2413b, 0x2f6ca0, 0xe0a63a, 0x3f8a62]));
    void area;
  };

  const greens = (pts: P2[], y = 0.38, mow = 0, seed = 0) => {
    let cx = 0;
    let cz = 0;
    for (const p of pts) {
      cx += p[0] / pts.length;
      cz += p[1] / pts.length;
    }
    flat(cx, cz).poly(pts, y, mat(GR, { pat: PAT.GRASS, fx: mow, seed }));
  };
  const ribbon = (pts: P2[], w: number, y: number, m: Mat) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const N = (k: number): P2 => {
        const a = pts[Math.max(0, k - 1)];
        const c = pts[Math.min(pts.length - 1, k + 1)];
        const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        return [((c[1] - a[1]) / l) * (w / 2), (-(c[0] - a[0]) / l) * (w / 2)];
      };
      const a = pts[i];
      const c = pts[i + 1];
      const na = N(i);
      const nc = N(i + 1);
      flat(a[0], a[1]).quad([a[0] - na[0], y, a[1] - na[1]], [c[0] - nc[0], y, c[1] - nc[1]], [c[0] + nc[0], y, c[1] + nc[1]], [a[0] + na[0], y, a[1] + na[1]], m);
    }
  };
  const curve = (p: P2[], n = 6): P2[] => {
    const o: P2[] = [];
    for (let i = 0; i < p.length - 1; i++) {
      const [p0, p1, p2, p3] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const f = (q: 0 | 1) => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t * t + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t * t * t);
        o.push([f(0), f(1)]);
      }
    }
    o.push(p[p.length - 1]);
    return o;
  };
  const PATH = mat(0xe9dec4);
  const bench = (x: number, z: number) => flat(x, z).cbox(x, 0.38, z, 1.7, 0.45, 0.5, mat(0xa9774f), { skip: 'L' });
  const fountain = (x: number, z: number, s = 1) => {
    const b = flat(x, z);
    b.cyl(x, z, 3.4 * s, 0.38, 1.1, 18, mat(0xd8d0c0), mat(0, { pat: PAT.WATER, fx: 0.7 }));
    b.lathe(x, z, [[0.7 * s, 1.1], [0.35 * s, 2], [1.5 * s, 2.5], [1.6 * s, 2.7]], 12, mat(0xe2dac9));
    b.disc(x, 2.66, z, 1.5 * s, 12, mat(0xc9eef5));
    b.lathe(x, z, [[0.3 * s, 2.7], [0.6 * s, 3.4], [0.05, 4.3 * s]], 8, mat(0xe9fbff));
  };

  /** Small park filling a whole block. */
  const square = (X0: number, Z0: number, X1: number, Z1: number, r: Rng, inner: (cx: number, cz: number) => void, dens = 1) => {
    const cx = (X0 + X1) / 2;
    const cz = (Z0 + Z1) / 2;
    greens(roundRect(X0, Z0, X1, Z1, 3), 0.4, 0, ri(r, 0, 200));
    ribbon([[X0, Z0], [X1, Z1]], 2.6, 0.43, PATH);
    ribbon([[X0, Z1], [X1, Z0]], 2.6, 0.44, PATH);
    flat(cx, cz).disc(cx, 0.45, cz, 7, 20, PATH);
    inner(cx, cz);
    for (let i = 0; i < 42 * dens; i++) {
      const x = rr(r, X0 + 1.5, X1 - 1.5);
      const z = rr(r, Z0 + 1.5, Z1 - 1.5);
      const k = (Z1 - Z0) / (X1 - X0);
      const d1 = Math.abs(z - Z0 - (x - X0) * k);
      const d2 = Math.abs(z - Z1 + (x - X0) * k);
      if (Math.hypot(x - cx, z - cz) < 8.6 || d1 < 2.4 || d2 < 2.4) continue;
      tree(x, z, r() < 0.2 ? 1 : 0, 0.72, 0.4);
    }
    for (const [i, j] of [[-6, 8], [6, 8], [9, 3], [-9, 3]]) bench(cx + i, cz + j);
  };

  const special = (name: string, X0: number, Z0: number, X1: number, Z1: number, r: Rng) => {
    const cx = (X0 + X1) / 2;
    const cz = (Z0 + Z1) / 2;
    if (name === 'grandcentral') put(X0, Z0, X1, Z1, 122, (b) => LM.grandCentral(b, cx, cz));
    else if (name === 'rockefeller') put(X0 + 2, Z0, X1 - 2, Z0 + 18, 122, (b) => LM.rockefeller(b, cx, Z0 + 9));
    else if (name === 'empire') put(X0, Z0, X1, Z1, 178, (b) => LM.empireState(b, cx, cz));
    else if (name === 'arena')
      put(X0 + 6, Z0, X1 - 6, Z1, 17, (b) => {
        b.push().translate(cx, 0, cz - 1).scale(0.86);
        LM.arena(b, 0, 0);
        b.pop();
      });
    else if (name === 'vessel') {
      put(X0 + 6, Z0 + 1, X0 + 26, Z0 + 16, 96, (b) => building(b, 'glass', X0 + 6, Z0 + 1, X0 + 26, Z0 + 15, 25, rngFrom(77)));
      put(X0 + 28, Z0 + 1, X1, Z0 + 15, 78, (b) => building(b, 'glass', X0 + 28, Z0 + 1, X1, Z0 + 15, 20, rngFrom(79)));
      put(cx - 8, Z1 - 15, cx + 9, Z1, 21, (b) => LM.vessel(b, cx, Z1 - 8));
      for (const k of [-19, -15, 15, 19]) tree(cx + k, Z1 - 5, 0, 0.6);
    } else if (name === 'madison') square(X0, Z0, X1, Z1, r, (x, z) => fountain(x, z));
    else if (name === 'union')
      square(X0, Z0, X1, Z1, r, (x, z) => {
        const b = flat(x, z);
        b.cbox(x, 0.4, z, 3, 3.4, 4.4, mat(0xd8d0c0));
        b.cbox(x, 3.8, z, 0.9, 1.6, 2.4, mat(0x6f9a86));
        b.blob(x, 6, z + 0.2, 0.55, 0.9, 0.5, 6, 4, mat(0x6f9a86));
        for (let i = 0; i < 5; i++) {
          // farmers market
          const X = X0 + 5 + i * 5;
          b.cbox(X, 0.4, Z1 - 3, 3.4, 1, 1.6, mat(0xc79a66), { skip: 'L' });
          b.quad([X - 2, 3, Z1 - 1.6], [X + 2, 3, Z1 - 1.6], [X + 2, 3.8, Z1 - 4.4], [X - 2, 3.8, Z1 - 4.4], mat(pick(r, [0xc2413b, 0x3f8a62, 0xe0a63a]), { pat: PAT.STRIPES, c2: 0xf7f4ea, cw: 0.8 }));
        }
      });
    else if (name === 'washington')
      square(X0, Z0, X1, Z1, r, (x, z) => {
        fountain(x, z + 1, 1.1);
        put(x - 6, z - 14, x + 6, z - 9, 15, (b) => {
          b.push().translate(0, 0.4, 0);
          LM.washingtonArch(b, x, z - 11.5);
          b.pop();
        });
      }, 0.8);
    else if (name === 'tompkins') square(X0, Z0, X1, Z1, r, (x, z) => bench(x, z), 1.3);
    else if (name === 'wtc') {
      put(cx - 4, Z0 + 2, cx + 22, Z0 + 28, 186, (b) => LM.oneWorldTrade(b, cx + 9, Z0 + 15));
      put(X0, Z0 + 1, X0 + 18, Z0 + 16, 92, (b) => building(b, 'glass', X0, Z0 + 1, X0 + 18, Z0 + 16, 24, rngFrom(41)));
      for (let i = 0; i < 5; i++) tree(X0 + 3 + i * 4, Z1 - 4, 0, 0.6);
    } else if (name === 'memorial') {
      for (const k of [-12, 11]) {
        const b = flat(cx + k, cz);
        const s = 8;
        const X = cx + k;
        b.box(X - s, 0.35, cz - s, X + s, 1.1, cz + s, mat(0x4f5a60), { top: mat(0x3f4a50), skip: 'L' });
        b.quad([X - s + 1, 1.12, cz + s - 1], [X + s - 1, 1.12, cz + s - 1], [X + s - 1, 1.12, cz - s + 1], [X - s + 1, 1.12, cz - s + 1], mat(0, { pat: PAT.WATER, fx: 0.1 }));
        b.quad([X - 2.6, 1.14, cz + 2.6], [X + 2.6, 1.14, cz + 2.6], [X + 2.6, 1.14, cz - 2.6], [X - 2.6, 1.14, cz - 2.6], mat(0x1f2a30));
      }
      for (let i = 0; i < 34; i++) {
        const x = rr(r, X0 + 1, X1 - 1);
        const z = rr(r, Z0 + 1, Z1 - 1);
        if ([-12, 11].some((k) => Math.abs(x - cx - k) < 9.6 && Math.abs(z - cz) < 9.6)) continue;
        tree(x, z, 0, 0.6);
      }
    } else if (name === 'exchange') {
      put(cx - 14.5, Z0 + 4, cx + 14.5, Z1 - 5, 25, (b) => LM.stockExchange(b, cx, cz + 2));
      siteBuilding.nyx = ids - 1;
      siteTop.nyx = 26;
      put(X1 - 8, Z0, X1, Z1 - 6, 70, (b) => building(b, 'deco', X1 - 8.5, Z0, X1, Z1 - 6, 16, rngFrom(5)));
      put(X0, Z0, X0 + 8.5, Z1 - 6, 60, (b) => building(b, 'slab', X0, Z0, X0 + 8.5, Z1 - 6, 15, rngFrom(6)));
      // bronze bull
      const b = flat(cx + 18, Z1);
      b.blob(cx + 13, 1.6, Z1 - 1.6, 1.5, 0.8, 0.75, 8, 5, mat(0xa9763c));
      b.blob(cx + 14.6, 1.9, Z1 - 1.5, 0.6, 0.6, 0.5, 6, 4, mat(0xa9763c));
      for (const [i, j] of [[-1, 0.4], [-1, -0.4], [1, 0.4], [1, -0.4]]) b.cbox(cx + 13 + i * 0.9, 0.35, Z1 - 1.6 + j, 0.3, 0.9, 0.3, mat(0x8a5f30));
    }
  };

  // Manhattan blocks
  for (let j = 0; j <= 22; j++) {
    for (let i = 0; i <= 4; i++) {
      if (!hasBlock(i, j)) continue;
      const area = areaOf(i, j);
      const r = rngFrom(1000 + i * 97 + j * 1013);
      const [X0, Z0, X1, Z1] = blockRect(i, j);
      const key = `${i},${j}`;
      const full = `${i},${j},0`;
      const busy = area === 'times' ? 1 : ['midtown', 'fidi', 'soho', 'flatiron'].includes(area) ? 0.75 : 0.42;
      const tr = ['times', 'midtown', 'fidi', 'hudson'].includes(area) ? 0.28 : ['ues', 'uws', 'village'].includes(area) ? 0.85 : 0.55;
      if (cutByBroadway(i, j)) {
        const outer = roundRect(X0 - PV, Z0 - PV, X1 + PV, Z1 + PV, 4);
        const w = BW.h * Math.hypot(1, BW.k);
        const L = clip(outer, (q) => q[0] - (bwX(q[1]) - w));
        const Rt = clip(outer, (q) => bwX(q[1]) + w - q[0]);
        for (const [p, side] of [[L, 0], [Rt, 1]] as [P2[], number][]) {
          if (p.length < 3 || areaPoly(p) < 60) continue;
          pave(p);
          const inn = insetPoly(p, PV);
          const xs = inn.map((q) => q[0]);
          const zs = inn.map((q) => q[1]);
          const [ax, bx, az, bz] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
          if (key === '2,13' && side === 1) {
            put(ax, az, bx, bz, 67, (b) => LM.flatiron(b, inn));
            continue;
          }
          if (key === '1,9' && side === 1) {
            // the narrow screen tower at the crossroads of the world
            put(ax, az, bx, bz, 64, (b) => {
              b.extrude(inn, 0, 62, mat(0xd8d4ca, { pat: PAT.PIERS, c2: 0x55626c, cw: 1.8, ch: FL, fx: 0.4, fy: 0.6, lit: 0.5 }), { top: mat(0xcfcac0) });
              mast(b, (ax + bx) / 2 - 2, 62, az + 8, 16);
            });
            continue;
          }
          if (key === '2,11' && side === 1) {
            // library and lawn
            const lx = (bwX(Z0) + w + PV + 1 + X1) / 2;
            greens(insetPoly(clip(inn, (q) => q[1] - (Z1 - 3)), 1), 0.42, 1, 7);
            put(X1 - 15, Z0 + 1, X1, Z1 - 1, 15, (b) => {
              walls(b, X1 - 15, Z0 + 1, X1 - 1.4, Z1 - 1, 0, 13, mat(0xe7e0d0, { pat: PAT.ARCH, c2: 0x55646e, cw: 4.4, ch: 13, fx: 0.5, fy: 0.62, lit: 1 }));
              flatRoof(b, X1 - 15, Z0 + 1, X1 - 1.4, Z1 - 1, 13, mat(0xf1ebdd), mat(0x9fb3a6, { pat: PAT.ROOF, cw: 3 }), 1.2);
              for (let k = 0; k < 6; k++) b.cyl(X1 - 0.5, Z0 + 6 + k * 4, 0.6, 0.3, 11.5, 8, mat(0xf4eee1), null);
              b.box(X1 - 1.4, 11.5, Z0 + 4, X1 + 0.5, 13.6, Z0 + 28, mat(0xf4eee1), { skip: 'L' });
            });
            for (let k = 0; k < 10; k++) tree(lx - 9 + (k % 5) * 1.2 + k * 0.4, Z1 - 2.5 - (k % 2) * 25, 0, 0.62, 0.4);
            continue;
          }
          const shop = side === 1 ? siteAt.get(`shop:${full}`) : undefined;
          const lotId = side === 0 ? (siteAt.get(`lot:${full}`) ?? siteAt.get(`garage:${full}`)) : undefined;
          const off = side === 0 ? siteAt.get(`office:${full}`) : undefined;
          // slice the piece into two or three plots along its depth
          const wide = bx - ax > 27;
          const parts: P2[][] = [];
          const mz = lotId ? Z1 - 16.4 : (az + bz) / 2 + rr(r, -2, 2);
          const back = clip(inn, (q) => q[1] - (mz - 0.4));
          const front = clip(inn, (q) => mz + 0.4 - q[1]);
          for (const [half, isF] of [[back, 0], [front, 1]] as [P2[], number][]) {
            if (areaPoly(half) < 40) continue;
            const hx = half.map((q) => q[0]);
            const [h0, h1] = [Math.min(...hx), Math.max(...hx)];
            const cut = isF && lotId ? h0 + 21.5 : (h0 + h1) / 2;
            if (wide || (isF && lotId)) {
              if (!(isF && lotId)) parts.push(clip(half, (q) => q[0] - (cut - 0.3)));
              parts.push(clip(half, (q) => cut + 0.3 - q[0]));
            } else parts.push(half);
          }
          if (lotId) siteTop[lotId] = 6;
          let last = 0;
          let lastH = 0;
          for (const q of parts) {
            if (q.length < 3 || areaPoly(q) < 42) continue;
            const qz = q.map((e) => e[1]);
            const isBack = Math.max(...qz) < mz + 1;
            const f = isBack ? ri(r, 9, 17) : ri(r, 5, 8);
            const qx = q.map((e) => e[0]);
            last = put(Math.min(...qx), Math.min(...qz), Math.max(...qx), Math.max(...qz), GF + f * FL, (b) => polyBuilding(b, q, f, r));
            lastH = GF + f * FL + 1;
            if (off && isBack && !siteBuilding[off]) {
              siteBuilding[off] = last;
              siteTop[off] = lastH;
            }
          }
          if (shop) {
            siteBuilding[shop] = last;
            siteTop[shop] = lastH;
          }
        }
        loops.push({ x0: X0 - 1.7, z0: Z0 - 1.7, x1: X1 + 1.7, z1: Z1 + 1.7, busy: 0 });
        lamp(X1 + 0.8, Z1 + 2.3);
        continue;
      }
      pave(roundRect(X0 - PV, Z0 - PV, X1 + PV, Z1 + PV, 4));
      dress(X0, Z0, X1, Z1, area, r, { trees: tr, busy });
      if (SPECIAL[key]) {
        special(SPECIAL[key], X0, Z0, X1, Z1, r);
        continue;
      }
      if (key === '3,9') {
        put(X0, Z0 + 1, X0 + 20, Z1, 47, (b) => LM.stPatricks(b, X0 + 10, Z0 + 16.5));
        fill(full, X0 + 21, Z0, X1, Z1, area, r);
        // commercial bank on this block
        siteTop.bank1 = 20;
        continue;
      }
      if (key === '4,10') {
        put(X0, Z0, X0 + 25, Z0 + 25, 140, (b) => LM.chrysler(b, X0 + 12.6, Z0 + 12.6));
        fill(full, X0 + 26, Z0, X1, Z1, area, r);
        continue;
      }
      if (key === '4,9') {
        put(X1 - 22, Z0, X1, Z0 + 22, 128, (b) => LM.citigroup(b, X1 - 11.5, Z0 + 11));
        const lot = siteAt.get(`lot:${full}`);
        if (lot) siteTop[lot] = 6;
        put(X0, Z0, X0 + 23, Z0 + 14, 60, (b) => building(b, 'deco', X0, Z0, X0 + 23, Z0 + 14, 14, r));
        put(X1 - 20, Z1 - 9, X1, Z1, 20, (b) => building(b, 'loft', X1 - 24, Z1 - 9, X1, Z1, 4, r));
        continue;
      }
      if (key === '3,8') {
        put(X1 - 16, Z0, X1 - 1, Z0 + 15, 190, (b) => LM.parkTower(b, X1 - 8.6, Z0 + 7.4));
        fill(full, X0, Z0, X1 - 17, Z1, area, r);
        put(X1 - 16, Z1 - 15, X1, Z1, 30, (b) => building(b, 'prewar', X1 - 16, Z1 - 15, X1, Z1, 7, r));
        continue;
      }
      if (key === '2,20') {
        put(X0 + 22, Z0, X1, Z0 + 22, 122, (b) => LM.woolworth(b, X0 + 34, Z0 + 10));
        const lot = siteAt.get(`lot:${full}`);
        if (lot) siteTop[lot] = 6;
        put(X0, Z0, X0 + 20, Z0 + 14, 56, (b) => building(b, 'slab', X0, Z0, X0 + 20, Z0 + 14, 14, r));
        const s = siteAt.get(`shop:${full}`);
        const id = put(X1 - 15, Z1 - 10, X1, Z1, 21, (b) => building(b, 'loft', X1 - 15, Z1 - 9, X1, Z1, 4, r));
        if (s) {
          siteBuilding[s] = id;
          siteTop[s] = 20;
        }
        continue;
      }
      if (key === '2,21') {
        put(X0 + 23, Z0 + 1, X1, Z0 + 18, 20, (b) => LM.oculus(b, X0 + 35, Z0 + 12));
        const off = siteAt.get(`office:${full}`);
        const id = put(X0, Z0, X0 + 21, Z0 + 15, 104, (b) => building(b, 'glass', X0, Z0, X0 + 21, Z0 + 15, 28, r));
        if (off) {
          siteBuilding[off] = id;
          siteTop[off] = 106;
        }
        put(X0, Z1 - 14, X0 + 28, Z1, 30, (b) => building(b, 'deco', X0, Z1 - 14, X0 + 26, Z1, 7, r));
        const s = siteAt.get(`shop:${full}`);
        const id2 = put(X1 - 17, Z1 - 12, X1, Z1, 28, (b) => building(b, 'prewar', X1 - 17, Z1 - 12, X1, Z1, 7, r));
        if (s) {
          siteBuilding[s] = id2;
          siteTop[s] = 30;
        }
        continue;
      }
      if (i === 0 && j >= 13 && j <= 15) {
        fill(full, X0 + 7.5, Z0, X1, Z1, area, r);
        continue;
      }
      if (key === '3,4') {
        put(X0, Z0 + 2, X0 + 27, Z0 + 18, 20, (b) => LM.guggenheim(b, X0 + 9.5, Z0 + 10));
        const lot = siteAt.get(`lot:${full}`);
        if (lot) siteTop[lot] = 6;
        put(X0 + 28, Z0, X1, Z0 + 15, 40, (b) => building(b, 'prewar', X0 + 28, Z0, X1, Z0 + 15, 10, r));
        put(X0 + 23, Z1 - 14, X1, Z1, 17, (b) => building(b, 'brownstone', X0 + 23, Z1 - 14, X1, Z1, 4, r));
        continue;
      }
      if (key === '0,5') {
        // natural history museum
        put(X0 + 8, Z0, X1, Z1 - 6, 19, (b) => {
          walls(b, X0 + 8, Z0, X1 - 1, Z1 - 7, 0, 15, mat(0xc69a86, { pat: PAT.ARCH, c2: 0x55646e, cw: 4, ch: 7.5, fx: 0.46, fy: 0.62, lit: 0.6 }));
          flatRoof(b, X0 + 8, Z0, X1 - 1, Z1 - 7, 15, mat(0xe2d3c0), mat(0x8fa89c, { pat: PAT.ROOF, cw: 3 }), 1.2);
          for (const k of [X0 + 10, X1 - 4]) b.lathe(k, Z1 - 8, [[2.4, 0], [2.4, 17], [2.8, 17.4], [0.1, 23]], 10, mat(0xb98a76));
          b.box(X0 + 20, 0, Z1 - 7, X0 + 32, 14, Z1 - 4.4, mat(0xe9dfcd, { pat: PAT.ARCH, c2: 0x4a565e, cw: 4, ch: 14, fx: 0.62, fy: 0.76, lit: 1 }), { top: mat(0xf0e8d8), skip: 'L' });
        });
        for (let k = 0; k < 9; k++) tree(X0 + 3 + k * 5, Z1 - 1.5, 0, 0.7);
        continue;
      }
      fill(full, X0, Z0, X1, Z1, area, r);
    }
    yield 0.12 + (j / 23) * 0.45;
  }
  // commercial bank next to the cathedral
  {
    const [X0, , X1, Z1] = blockRect(3, 9);
    void X0;
    void X1;
    siteTop.bank1 = 34;
    void Z1;
  }
  siteTop.ib = 88;

  // LED walls around Times Square
  {
    const led = (x: number, y: number, z: number, w: number, h: number, face: 'z' | 'x', seed: number) => {
      const b = flat(x, z);
      const m = mat(0x223, { pat: PAT.LED, cw: w, ch: h, seed });
      const f = mat(0x2a2e34);
      if (face === 'z') {
        b.box(x - w / 2 - 0.3, y - 0.3, z, x + w / 2 + 0.3, y + h + 0.3, z + 0.5, f, { skip: 'L' });
        b.quad([x - w / 2, y, z + 0.52], [x + w / 2, y, z + 0.52], [x + w / 2, y + h, z + 0.52], [x - w / 2, y + h, z + 0.52], m);
      } else {
        b.box(x, y - 0.3, z - w / 2 - 0.3, x + 0.5, y + h + 0.3, z + w / 2 + 0.3, f, { skip: 'L' });
        b.quad([x + 0.52, y, z + w / 2], [x + 0.52, y, z - w / 2], [x + 0.52, y + h, z - w / 2], [x + 0.52, y + h, z + w / 2], m);
      }
    };
    const [, , ax1, az1] = blockRect(1, 9);
    for (let i = 0; i < 5; i++) led(ax1 - 0.1, 8 + i * 9.5, az1 - 10, 7 + (i % 2) * 2, 7.5, 'x', 20 + i);
    for (let i = 0; i < 4; i++) led(ax1 - 3.4, 9 + i * 10, az1 - 2.6, 3.4, 8, 'z', 30 + i);
    for (const [i, j, y, s] of [[1, 10, 10, 41], [1, 10, 18, 42], [0, 10, 9, 43], [2, 9, 7, 44], [2, 10, 8, 45], [2, 10, 17, 46], [1, 8, 9, 47], [2, 8, 9, 48]] as [number, number, number, number][]) {
      const [x0, , x1, z1] = blockRect(i, j);
      led(i === 1 && j === 10 ? x0 + 22 : i === 2 ? x0 + 28 + (y > 15 ? 6 : 0) : x1 - 10, y, z1 + 0.1, 11, 6.6, 'z', s);
      if (!cutByBroadway(i, j)) led(x1 + 0.1, y + 2, z1 - 8, 10, 6.6, 'x', s + 20);
    }
    // red steps
    const [, z0, x1] = blockRect(1, 10);
    const b = flat(x1, z0);
    for (let i = 0; i < 6; i++) b.box(x1 - 1.4, 0.05, z0 - 5 + i * 0.9, x1 + 4.4, 3.4 - i * 0.55, z0 - 4 + i * 0.9, mat(0xd63a34, { em: 0.15 }), { skip: 'L' });
  }

  // ---------- Central Park ----------
  {
    const X0 = AV[1] + AH;
    const X1 = AV[3] - AH;
    const Z0 = ST(2) + SH;
    const Z1 = ST(7) - SH;
    const r = rngFrom(4242);
    pave(roundRect(X0, Z0, X1, Z1, 6));
    const P: P2[] = roundRect(X0 + 3, Z0 + 3, X1 - 3, Z1 - 3, 5);
    // sliced so that culling works
    for (let k = 0; k < 4; k++) {
      const a = Z0 + ((Z1 - Z0) * k) / 4;
      const c = Z0 + ((Z1 - Z0) * (k + 1)) / 4;
      greens(clip(clip(P, (q) => a - q[1]), (q) => q[1] - c), 0.4, 0, 12);
    }
    loops.push({ x0: X0 + 1.4, z0: Z0 + 1.4, x1: X1 - 1.4, z1: Z1 - 1.4, busy: 1 });
    const pond = (pts: P2[], y = 0.44) => {
      const s = sm(pts, 3);
      let cx = 0;
      let cz = 0;
      for (const p of s) {
        cx += p[0] / s.length;
        cz += p[1] / s.length;
      }
      flat(cx, cz).poly(insetPoly(s, -1.1), y, mat(0xe3d6b4));
      flat(cx, cz).poly(s, y + 0.03, mat(0, { pat: PAT.WATER, fx: 0.55 }));
      flat(cx, cz).poly(insetPoly(s, 1.2), y + 0.05, mat(0, { pat: PAT.WATER, fx: 0.15 }));
      return s;
    };
    const res = pond([[104, -426], [134, -436], [176, -430], [192, -408], [182, -384], [148, -378], [112, -386], [98, -404]]);
    const lake = pond([[106, -304], [122, -314], [138, -304], [156, -310], [162, -296], [146, -286], [132, -290], [116, -280], [102, -288]]);
    const pnd = pond([[170, -226], [186, -232], [196, -222], [188, -213], [172, -214]]);
    const lawn: P2[] = [];
    for (let i = 0; i < 24; i++) lawn.push([148 + Math.cos((i / 24) * 6.283) * 25, -346 + Math.sin((i / 24) * 6.283) * 19]);
    greens(lawn, 0.45, 1, 40);
    for (const [x, z, a] of [[134, -354, 0], [162, -354, 1.57], [134, -338, -1.57], [162, -338, 3.14]]) {
      const b = flat(x, z);
      b.at(x, 0.47, z, a, () => {
        b.poly([[0, 0], [5, 0], [4.6, 2.6], [2.6, 4.6], [0, 5]], 0, mat(0xcf9f69));
        b.poly([[0.9, 0.9], [2.9, 0.9], [2.9, 2.9], [0.9, 2.9]], 0.02, mat(0x9fcb58));
      });
    }
    greens(sm([[104, -262], [128, -270], [138, -250], [128, -232], [104, -234]], 2), 0.45, 1, 60);
    const paths: P2[][] = [
      curve([[X0 + 10, Z0 + 8], [96, -404], [94, -372], [112, -340], [102, -318], [96, -286], [100, -250], [112, -222], [140, -212], [162, -214]]),
      curve([[X1 - 10, Z0 + 8], [198, -404], [194, -374], [178, -346], [180, -316], [178, -292], [186, -262], [178, -240], [160, -226], [140, -212]]),
      curve([[94, -372], [120, -371], [148, -370], [176, -371], [194, -374]]),
      curve([[102, -318], [130, -322], [160, -321], [180, -316]]),
      curve([[100, -250], [120, -272], [142, -276], [160, -268], [186, -262]]),
      curve([[148, -276], [150, -258], [146, -238], [140, -212]]),
    ];
    paths.forEach((p, i) => ribbon(p, i < 2 ? 3.4 : 2.2, 0.47 + i * 0.006, PATH));
    fountain(150, -278, 1.5);
    // carousel
    {
      const b = flat(118, -244);
      put(112, -250, 124, -238, 7, (q) => {
        q.cyl(118, -244, 4.6, 0.4, 0.8, 14, mat(0xd8d0c0));
        for (let i = 0; i < 8; i++) q.cbox(118 + Math.cos(i * 0.785) * 4, 0.8, -244 + Math.sin(i * 0.785) * 4, 0.22, 3, 0.22, mat(0xe0b23c), { skip: 't' });
        q.cyl(118, -244, 1.4, 0.8, 3.8, 10, mat(0xf0e6cf), null);
        q.lathe(118, -244, [[5.2, 3.7], [5, 4.4], [0.1, 7.2]], 16, mat(0xc2413b, { pat: PAT.STRIPES, c2: 0xf7f2e4, cw: 2 }));
      });
      void b;
    }
    // castle on the rock
    put(138, -328, 150, -318, 15, (b) => {
      b.lathe(144, -323, [[8, 0.4], [6.6, 2.4], [5.2, 3]], 9, mat(0x9a958c), { sz: 0.8 });
      b.disc(144, 3, -323, 5.2, 9, mat(0xa39d92), 1, 0.8);
      walls(b, 140.4, -325, 147, -321.4, 3, 8, mat(0xb9b2a4, { pat: PAT.STONE, cw: 1.4, ch: 0.8 }));
      b.box(140.2, 8, -325.2, 147.2, 8.7, -321.2, mat(0xc9c2b3));
      b.cyl(146.6, -322, 1.5, 3, 13, 10, mat(0xb9b2a4, { pat: PAT.STONE, cw: 1.4, ch: 0.8 }));
      b.lathe(146.6, -322, [[1.8, 13], [0.05, 16]], 10, mat(0x7f8c8a));
    });
    // boathouse and the art museum on Fifth
    put(164, -304, 174, -296, 6, (b) => {
      walls(b, 164, -304, 174, -297, 0.4, 4, mat(0xe9e0cc, { pat: PAT.ARCH, c2: 0x5d6f78, cw: 2.4, ch: 3.6, fx: 0.6, fy: 0.7, lit: 1 }));
      b.hip(163.4, -304.6, 174.6, -296.4, 4, 2.4, 4.6, 3.2, mat(0x7fa99a));
    });
    put(184, -360, 205, -316, 17, (b) => {
      walls(b, 186, -360, 203, -316, 0, 13, mat(0xe6dcc6, { pat: PAT.ARCH, c2: 0x5a6872, cw: 5.6, ch: 13, fx: 0.5, fy: 0.7, lit: 1 }));
      flatRoof(b, 186, -360, 203, -316, 13, mat(0xf0e8d6), mat(0xb9cdd2, { pat: PAT.CURTAIN, c2: 0xe9e4d6, cw: 3, ch: 3, fx: 0.08, fy: 0.08 }), 1.2);
      for (let k = 0; k < 4; k++) for (const e of [-0.9, 0.9]) b.cyl(204, -352 + k * 9.4 + e, 0.55, 0.3, 11.6, 8, mat(0xf4ecdc), null);
      b.box(203, 11.6, -356, 205, 13.8, -320, mat(0xf4ecdc), { skip: 'L' });
      for (let k = 0; k < 4; k++) b.box(204.4, 0.2, -350, 207.8 - k * 0.8, 0.6 + k * 0.45, -326, mat(0xe0d6c2), { skip: 'LR' });
    });
    // rowing boats
    for (const [x, z, a] of [[116, -300, 0.4], [128, -298, 1.3], [146, -300, 2.2], [152, -294, 0.2]]) {
      const b = flat(x, z);
      b.at(x, 0.5, z, a, () => b.extrude([[-0.7, -1.6], [0.7, -1.6], [0.8, 0.4], [0, 2], [-0.8, 0.4]], 0, 0.45, mat(0xb9753f), { top: mat(0xe2c79a) }));
    }
    const inside = (p: P2[], x: number, z: number) => {
      let c = false;
      for (let i = 0, k = p.length - 1; i < p.length; k = i++) if (p[i][1] > z !== p[k][1] > z && x < ((p[k][0] - p[i][0]) * (z - p[i][1])) / (p[k][1] - p[i][1]) + p[i][0]) c = !c;
      return c;
    };
    const avoid = [insetPoly(res, -3), insetPoly(lake, -3), insetPoly(pnd, -3), insetPoly(lawn, -2), sm([[102, -266], [130, -273], [141, -250], [130, -229], [102, -231]], 2)];
    for (let i = 0; i < 760; i++) {
      const x = rr(r, X0 + 5, X1 - 5);
      const z = rr(r, Z0 + 5, Z1 - 5);
      if (avoid.some((p) => inside(p, x, z))) continue;
      if (x > 182 && z > -363 && z < -312) continue;
      if (Math.hypot(x - 118, z + 244) < 8 || Math.hypot(x - 144, z + 323) < 8 || Math.hypot(x - 169, z + 300) < 8 || Math.hypot(x - 150, z + 278) < 7) continue;
      if (paths.some((p) => p.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.2))) continue;
      tree(x, z, r() < 0.16 ? 1 : r() < 0.08 ? 2 : 0, rr(r, 0.7, 1.05), 0.4);
    }
    // Columbus Circle
    const b = flat(80, -200);
    b.cyl(80, -200, 8, 0.02, 0.4, 24, mat(shade(PAVE, 0.88)), mat(PAVE));
    b.cyl(80, -200, 5.4, 0.4, 0.45, 24, mat(GR), mat(GR, { pat: PAT.GRASS, fx: 0 }));
    b.cyl(80, -200, 0.8, 0.4, 13, 8, mat(0xe0d8c8), null, 0.6);
    b.cbox(80, 0.4, -200, 2.4, 2, 2.4, mat(0xd2c8b4));
    b.cbox(80, 13, -200, 0.9, 2.4, 0.9, mat(0xe9e2d3));
  }
  yield 0.62;

  // ---------- waterfront, west side and tip ----------
  {
    const r = rngFrom(88);
    // riverside greenway
    for (let j = 0; j < 20; j++) {
      const z = ST(j);
      greens(roundRect(-11, z + 2, 1.5, z + 48, 2.4), 0.05, 0, j);
      ribbon([[-7, z + 2], [-7, z + 48]], 2, 0.08, PATH);
      for (let k = 0; k < 7; k++) tree(rr(r, -4.6, 0.6), z + 5 + k * 6.4, 0, 0.62, 0.02);
    }
    // piers on the Hudson
    const pier = (z: number, len: number, w: number, c: number) => {
      const b = flat(-15 - len / 2, z);
      b.box(-15 - len, -1.1, z - w / 2, -13, 0.2, z + w / 2, mat(0xa88f70), { top: mat(c, { pat: PAT.PLANKS, cw: 3, ch: 0.8, c2: shade(c, 0.92) }), skip: 'L' });
    };
    pier(-72, 46, 13, 0xcdb692);
    put(-66, -90, 10, -74, 26, (b) => LM.carrier(b, -26, -93));
    pier(112, 52, 20, 0xc9c2b2);
    greens(roundRect(-62, 104, -18, 120, 3), 0.24, 0, 5);
    for (let i = 0; i < 16; i++) tree(rr(r, -60, -20), rr(r, 105, 119), 0, 0.6, 0.24);
    pier(262, 44, 14, 0xcdb692);
    pier(420, 56, 16, 0xb9bdbf);
    // cruise ship
    put(-90, 372, -20, 392, 30, (b) => {
      const hull: P2[] = [[-22, 376], [-22, 388], [-78, 388], [-92, 382], [-78, 376]];
      b.extrude(hull, -1, 5, mat(0xf4f5f3), { top: mat(0xe4e4df) });
      b.extrude(insetPoly(hull, -0.05), -1, 0.4, mat(0x2f4f86), { top: null });
      for (let i = 0; i < 5; i++) b.box(-76 + i * 3, 5 + i * 2.8, 377 + i * 0.4, -25 - i * 3, 7.8 + i * 2.8, 387 - i * 0.4, mat(0xf7f8f6, { pat: PAT.WIN, c2: 0x466073, cw: 2, ch: 2.8, fx: 0.6, fy: 0.5, lit: 0.8 }), { top: mat(0x6fb6cc), skip: 'L' });
      b.cyl(-40, 382, 2, 19, 25, 10, mat(0xd8483f), mat(0x2b2f33));
      b.cyl(-48, 382, 2, 19, 25, 10, mat(0xd8483f), mat(0x2b2f33));
    });
    // elevated park
    {
      const b = chunk(25, 170);
      b.bld = 0;
      for (let j = 13; j <= 15; j++) {
        const q = chunk(25, ST(j) + 25);
        q.bld = 0;
        const z0 = ST(j) - (j === 13 ? -8 : 0);
        const z1 = ST(j + 1) - (j === 15 ? 10 : 0);
        q.box(22.8, 5.2, z0, 28.2, 6.3, z1, mat(0x6f7f86), { top: mat(0xd7ccb6, { pat: PAT.PLANKS, cw: 3, ch: 0.9, c2: 0xc7baa1 }), skip: 'L' });
        for (let z = z0 + 2; z < z1 - 2; z += 7) {
          q.box(23.2, 0.35, z, 23.9, 5.2, z + 0.7, mat(0x5b6a70), { skip: 'tL' });
          q.box(27.1, 0.35, z, 27.8, 5.2, z + 0.7, mat(0x5b6a70), { skip: 'tL' });
          q.box(23.1, 6.3, z, 24.7, 6.7, z + 5, mat(0x9a7a5c), { top: mat(0x8db45c), skip: 'L' });
          tree(23.9, z + 2.6, 3, 0.9, 6.5);
          if (r() < 0.5) tree(27.4, z + 2, 0, 0.34, 6.3);
        }
      }
    }
    // Battery Park
    greens(sm([[66, 612], [100, 616], [180, 614], [262, 612], [288, 614], [246, 650], [172, 664], [98, 642]], 2), 0.1, 0, 30);
    ribbon(curve([[84, 616], [120, 634], [170, 648], [220, 640], [270, 616]]), 3, 0.14, PATH);
    ribbon(curve([[170, 612], [172, 630], [170, 662]]), 3, 0.15, PATH);
    put(120, 622, 142, 640, 7, (b) => {
      b.cyl(131, 631, 9.5, 0.1, 5, 22, mat(0xa9705a, { pat: PAT.ARCH, c2: 0x3f4a50, cw: 4, ch: 5, fx: 0.3, fy: 0.4 }), mat(0xc9b79c));
      b.cyl(131, 631, 7, 5, 5.05, 20, mat(0x9fc062), mat(0x9fc062));
    });
    fountain(205, 632, 1.3);
    for (let i = 0; i < 90; i++) {
      const x = rr(r, 74, 282);
      const z = rr(r, 614, 658);
      if (Math.hypot(x - 131, z - 631) < 13 || Math.hypot(x - 205, z - 632) < 7) continue;
      const lim = 652 - Math.abs(x - 172) * 0.34;
      if (z > lim || Math.abs(z - (616 + Math.sin(((x - 84) / 186) * 3.14) * 32)) < 3) continue;
      tree(x, z, 0, 0.8, 0.1);
    }
    // ferry terminal
    put(282, 572, 322, 598, 13, (b) => {
      b.box(290, -1, 560, 330, 0.1, 602, mat(0xb9bdbf), { skip: 'L' });
      walls(b, 292, 568, 322, 592, 0, 9, mat(0xd99a4a, { pat: PAT.CURTAIN, c2: 0xf4efe2, cw: 2.6, ch: 4.5, fx: 0.1, fy: 0.12, lit: 1 }));
      b.box(290, 9, 566, 324, 10.6, 594, mat(0xf2efe6), { skip: 'L' });
    });
    // East River: heliport, seaport and the United Nations
    put(362, -50, 402, 26, 93, (b) => LM.unitedNations(b, 386, -18));
    pier2(b2(395, 478), 395, 478);
    function b2(x: number, z: number) {
      return flat(x, z);
    }
    function pier2(b: MeshBuilder, x: number, z: number) {
      b.box(376, -1.1, z - 8, x + 18, 0.2, z + 8, mat(0xa88f70), { top: mat(0xcdb692, { pat: PAT.PLANKS, cw: 3, ch: 0.8, c2: 0xbca581 }), skip: 'L' });
      b.box(380, 0.2, z - 6, x + 8, 6, z + 4, mat(0xb8574a, { pat: PAT.SHOP, cw: 5, ch: 6, c2: 0x5f7a86 }), { top: mat(0x7d8a8c), skip: 'L' });
    }
    // tall ship
    put(392, 490, 420, 498, 26, (b) => {
      b.at(406, -0.6, 493, Math.PI / 2, () => {
        b.extrude([[-2.6, -12], [2.6, -12], [3, 4], [0, 14], [-3, 4]], 0, 2.6, mat(0x3a3330), { top: mat(0xc79a66) });
        for (const z of [-7, 0, 7]) {
          b.cyl(0, z, 0.22, 2.6, 24, 5, mat(0x9a7a5c), null, 0.1);
          for (const y of [9, 14, 19]) b.cbox(0, y, z, 7 - y * 0.2, 0.2, 0.2, mat(0x9a7a5c));
          b.quad2([-2.8, 9.4, z + 0.3], [2.8, 9.4, z + 0.3], [2.2, 13.6, z + 0.3], [-2.2, 13.6, z + 0.3], mat(0xf6f1e2));
        }
      });
    });
    for (let z = -520; z < 520; z += 12) {
      if (z > -96 && z < 50) continue;
      if ([-200, 300, 400, 450].some((k) => Math.abs(k - z) < 14) || Math.abs(z - 478) < 14) continue;
      tree(370 + rr(r, -2, 2), z, 0, 0.62, 0.02);
    }
    // Harlem River end
    for (let i = 0; i < 24; i++) tree(rr(r, 20, 340), rr(r, -588, -568), 0, 0.8, 0);
  }
  yield 0.68;

  // ---------- Queens and Brooklyn ----------
  for (let j = 3; j <= 19; j++) {
    for (let k = 0; k <= 4; k++) {
      if (!hasBlockB(k, j)) continue;
      const area = areaOfB(j);
      const r = rngFrom(5000 + k * 97 + j * 1013);
      const [X0, Z0, X1, Z1] = blockRectB(k, j);
      const w = BAV[k + 1] - BAV[k];
      void w;
      pave(roundRect(X0 - PV - 1.5, Z0 - PV, X1 + PV + 1.5, Z1 + PV, 4));
      dress(X0, Z0, X1, Z1, area, r, { trees: 0.62, busy: k < 2 ? 0.4 : 0.22 });
      if (`${k},${j}` === '1,16') {
        // savings bank with a dome
        const id = put(X0 + 14, Z1 - 17, X0 + 32, Z1 - 1, 22, (b) => {
          const m = mat(0xe4dcc8, { pat: PAT.ARCH, c2: 0x55646e, cw: 4.5, ch: 12, fx: 0.46, fy: 0.62, lit: 1 });
          walls(b, X0 + 14, Z1 - 17, X0 + 32, Z1 - 3, 0, 12, m);
          b.box(X0 + 13.6, 12, Z1 - 17, X0 + 32.4, 13.4, Z1 - 2.6, mat(0xf0e9d8), { skip: 'L' });
          b.lathe(X0 + 23, Z1 - 10, [[5.4, 13.4], [5.4, 15], [4.8, 18], [2.6, 20.6], [0.4, 21.6], [0.3, 24]], 16, mat(0x7fae9b));
          for (let q = 0; q < 4; q++) b.cyl(X0 + 17.6 + q * 3.6, Z1 - 1.8, 0.55, 0.3, 11, 8, mat(0xf4ecdc), null);
          b.box(X0 + 15.6, 11, Z1 - 3, X0 + 30.4, 12.6, Z1 - 1, mat(0xf4ecdc), { skip: 'L' });
        });
        siteBuilding.bank2 = id;
        siteTop.bank2 = 24;
        put(X0, Z0, X1, Z0 + 13, 17, (b) => building(b, 'brownstone', X0, Z0, X1, Z0 + 13, 4, r));
        const s = siteAt.get(`shop:${k},${j},1`);
        const id2 = put(X1 - 14, Z1 - 15, X1, Z1, 18, (b) => building(b, 'walkup', X1 - 14, Z1 - 15, X1, Z1, 4, r));
        if (s) {
          siteBuilding[s] = id2;
          siteTop[s] = 19;
        }
        put(X0, Z1 - 15, X0 + 12, Z1, 18, (b) => building(b, 'walkup', X0, Z1 - 15, X0 + 12, Z1, 4, r));
        continue;
      }
      fill(`${k},${j},1`, X0, Z0, X1, Z1, area, r, k);
    }
    yield 0.68 + ((j - 3) / 17) * 0.2;
  }
  {
    const r = rngFrom(91);
    // Prospect Park
    const [x0, z0] = blockRectB(3, 15);
    const [, , x1, z1] = blockRectB(4, 17);
    pave(roundRect(x0 - PV, z0 - PV, x1 + PV, z1 + PV, 5));
    greens(roundRect(x0, z0, x1, z1, 5), 0.4, 0, 90);
    const pts = sm([[x0 + 60, z0 + 70], [x0 + 96, z0 + 60], [x0 + 108, z0 + 88], [x0 + 80, z0 + 112], [x0 + 54, z0 + 98]], 3);
    flat(x0 + 80, z0 + 86).poly(insetPoly(pts, -1.1), 0.44, mat(0xe3d6b4));
    flat(x0 + 80, z0 + 86).poly(pts, 0.48, mat(0, { pat: PAT.WATER, fx: 0.4 }));
    const L: P2[] = [];
    for (let i = 0; i < 20; i++) L.push([x0 + 32 + Math.cos(i * 0.314) * 22, z0 + 38 + Math.sin(i * 0.314) * 28]);
    greens(L, 0.45, 1, 120);
    ribbon(curve([[x0 + 4, z0 + 4], [x0 + 60, z0 + 20], [x0 + 70, z0 + 54], [x0 + 40, z0 + 80], [x0 + 20, z1 - 4]]), 3, 0.48, PATH);
    ribbon(curve([[x1 - 4, z0 + 4], [x1 - 20, z0 + 40], [x0 + 70, z0 + 54]]), 3, 0.49, PATH);
    for (let i = 0; i < 230; i++) {
      const x = rr(r, x0 + 3, x1 - 3);
      const z = rr(r, z0 + 3, z1 - 3);
      if (Math.hypot(x - x0 - 32, (z - z0 - 38) * 0.8) < 25 || Math.hypot(x - x0 - 80, z - z0 - 86) < 34) continue;
      tree(x, z, r() < 0.2 ? 1 : 0, 0.95, 0.4);
    }
    // waterfront park and carousel under the bridge
    for (let z = -380; z < 470; z += 9) {
      if ([-200, 300, 400, 450].some((k) => Math.abs(k - z) < 12)) continue;
      tree(rr(r, 509, 517), z + rr(r, -2, 2), 0, 0.7, 0);
    }
    put(505, 424, 517, 436, 8, (b) => {
      b.box(505, 0, 424, 517, 6, 436, mat(0xbfe0e8, { pat: PAT.CURTAIN, c2: 0xf4f4f0, cw: 2.4, ch: 3, fx: 0.1, fy: 0.08, lit: 1 }), { skip: 'L', top: mat(0xeef3f3) });
    });
    // big neon sign on the Queens shore
    const b = flat(512, -150);
    b.box(508, 1, -168, 508.6, 1.6, -128, mat(0x5b6a70));
    for (let i = 0; i < 6; i++) b.cbox(508.3, 0, -166 + i * 7.4, 0.4, 9, 0.4, mat(0x5b6a70), { skip: 't' });
    b.box(508, 4, -168, 508.8, 11, -128, mat(0xd63a4a, { em: 0.55 }), { skip: 'L' });
    for (let i = 0; i < 7; i++) b.box(508.8, 5, -166 + i * 5.4, 508.95, 10, -163.4 + i * 5.4, mat(0xfff3d8, { em: 0.9 }), { skip: 'tL' });
    // suburbs that fade out to the east
    for (let j = 0; j < 22; j++) {
      for (let k = 0; k < 9; k++) {
        const x = 892 + k * 17 + (j % 2) * 4;
        const z = -420 + j * 42;
        if (z > 470) continue;
        if (r() < 0.24 + k * 0.05) {
          for (let q = 0; q < 3; q++) tree(x + rr(r, 0, 12), z + rr(r, 0, 22), r() < 0.3 ? 2 : 0, 0.9, 0);
          continue;
        }
        put(x, z, x + 9, z + 10, 9.6, (q) => house(q, x, z, x + 9, z + 10, r));
        if (r() < 0.6) tree(x + 11, z + 13, 0, 0.7, 0);
      }
    }
    for (let i = 0; i < 160; i++) tree(rr(r, 1046, 1300), rr(r, -620, 900), r() < 0.4 ? 2 : 0, 1.1, 0);
    for (let i = 0; i < 90; i++) tree(rr(r, 560, 1000), rr(r, -640, -425), r() < 0.3 ? 2 : 0, 1.1, 0);
    // container port
    const cp = flat(560, 486);
    pave([[514, 470], [600, 470], [600, 508], [520, 504]], 0xb9bdbf, 0.12);
    LM.containerPort(cp, 536, 484);
  }
  yield 0.9;

  // ---------- airport ----------
  {
    const r = rngFrom(300);
    const b0 = flat(716, 600);
    b0.poly([[598, 548], [988, 548], [1010, 700], [1000, 790], [610, 790]], 0.03, mat(0xb4b6b5, { pat: PAT.PAVEMENT, cw: 9, ch: 9 }));
    const rw = (x0: number, x1: number, z: number, w: number) => flat((x0 + x1) / 2, z).quad([x0, 0.08, z + w / 2], [x1, 0.08, z + w / 2], [x1, 0.08, z - w / 2], [x0, 0.08, z - w / 2], mat(0x5d6165, { pat: PAT.RUNWAY, c2: 0xf6f5f0, cw: 18, ch: w }), x1 - x0, w);
    greens([[612, 668], [996, 668], [998, 690], [612, 690]], 0.06, 0, 1);
    greens([[612, 722], [998, 722], [996, 748], [612, 748]], 0.06, 0, 2);
    rw(606, 1000, 706, 22);
    rw(606, 990, 768, 22);
    for (const x of [640, 720, 800, 880, 960]) b0.quad([x - 6, 0.075, 706], [x + 6, 0.075, 706], [x + 6, 0.075, 640], [x - 6, 0.075, 640], mat(0x9da0a1));
    b0.quad([606, 0.07, 662], [996, 0.07, 662], [996, 0.07, 650], [606, 0.07, 650], mat(0x9da0a1));
    b0.quad([606, 0.09, 656.4], [996, 0.09, 656.4], [996, 0.09, 655.8], [606, 0.09, 655.8], mat(0xe9c23c));
    put(620, 566, 792, 588, 16, (b) => LM.terminal(b, 624, 794, 566, 588));
    put(806, 566, 816, 576, 50, (b) => LM.controlTower(b, 812, 574));
    for (let i = 0; i < 8; i++) {
      const x = 634 + i * 21.5;
      const b = flat(x, 594);
      // jet bridge
      b.box(x - 5.6, 2.8, 588, x - 3.8, 4.8, 597, mat(0xe3e5e4), { left: mat(0x9fb6bf), skip: 'L', bottom: true });
      b.cbox(x - 4.7, 0, 595, 0.6, 2.8, 0.6, mat(0x9aa0a3), { skip: 't' });
    }
    put(836, 560, 872, 588, 16, (b) => LM.hangar(b, 836, 560, 872, 588, 0x4a7fa8));
    put(880, 560, 916, 588, 16, (b) => LM.hangar(b, 880, 560, 916, 588, 0xc2843c));
    // car park and approach road
    put(640, 536, 700, 552, 11, (b) => {
      for (let k = 0; k < 3; k++) b.box(640, 0.1 + k * 3.4, 536, 700, 1.3 + k * 3.4, 552, mat(0xcfcbc2), { skip: 'L' });
      b.box(641, 0, 537, 699, 9, 551, mat(0x4f565b), { skip: 't' });
    });
    asphalt(620, 554, 830, 564);
    strip(620, 559, 795, 559, 10, false);
    for (let i = 0; i < 26; i++) tree(rr(r, 600, 1000), rr(r, 528, 545), 0, 0.8, 0);
    siteTop.jfk = 14;
    // Coney Island
    const w = flat(850, 880);
    w.poly(sm([[770, 838], [890, 884], [1010, 912], [1012, 926], [890, 912], [762, 856]], 1), 0.06, mat(0xf0deb0));
    put(826, 838, 862, 850, 38, (b) => LM.ferrisWheel(b, 842, 842));
    put(866, 836, 920, 860, 16, (b) => {
      // wooden coaster
      const m = mat(0xf3efe2);
      const P: [number, number, number][] = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        P.push([868 + t * 50, 3 + Math.abs(Math.sin(t * 9.4)) * (15 - t * 9), 846 + t * 12]);
      }
      for (let i = 0; i < 40; i++) {
        b.beam(P[i], P[i + 1], 0.7, mat(0xd8483f));
        b.beam([P[i][0], 0, P[i][2]], P[i], 0.24, m);
        if (i % 2) b.beam([P[i][0], 0, P[i][2]], [P[i + 1][0], P[i + 1][1] * 0.8, P[i + 1][2]], 0.16, m);
      }
    });
    for (let i = 0; i < 30; i++) {
      const x = 780 + i * 7.4;
      const z = 850 + (x - 780) * 0.3 + rr(r, 0, 9);
      const c = pick(r, [0xd8483f, 0x3f84c4, 0xf0b23c, 0x4fa56a]);
      w.cbox(x, 0.1, z, 0.1, 2, 0.1, m2(0xe9e6de), { skip: 't' });
      w.lathe(x, z, [[1.5, 2], [0.02, 2.7]], 8, mat(c, { pat: PAT.STRIPES, c2: 0xf8f5ec, cw: 1.2 }));
    }
    function m2(c: number) {
      return mat(c);
    }
  }
  yield 0.94;

  // ---------- The Bronx and New Jersey ----------
  {
    const r = rngFrom(700);
    pave(roundRect(170, -722, 264, -640, 8), 0xcfc9bc, 0.1);
    put(180, -716, 250, -648, 30, (b) => LM.stadium(b, 214, -682));
    for (let k = 0; k < 11; k++)
      for (let j = 0; j < 4; j++) {
        const x = -20 + k * 44;
        const z = -664 - j * 40;
        if (x > 130 && x < 290) continue;
        pave(roundRect(x, z, x + 34, z + 28, 3), PAVE, 0.2);
        const s = r() < 0.7 ? 'walkup' : 'prewar';
        const f = s === 'walkup' ? ri(r, 4, 5) : ri(r, 6, 8);
        put(x + 3, z + 4, x + 17, z + 24, floorsToHeight(s, f), (b) => building(b, s, x + 3, z + 4, x + 16.6, z + 24, f, r));
        put(x + 17, z + 4, x + 31, z + 24, 20, (b) => building(b, 'walkup', x + 17, z + 4, x + 31, z + 24, 4, r));
      }
    for (let i = 0; i < 120; i++) tree(rr(r, -40, 520), rr(r, -940, -630), r() < 0.2 ? 2 : 0, 1, 0);
    // Jersey side
    for (let j = 0; j < 30; j++) {
      const z = -880 + j * 46;
      if (z > 470) break;
      for (let k = 0; k < 4; k++) {
        const x = -262 - k * 40;
        if (r() < 0.16) {
          for (let q = 0; q < 6; q++) tree(x + rr(r, 0, 30), z + rr(r, 0, 36), 0, 0.95, 0);
          continue;
        }
        pave(roundRect(x, z, x + 32, z + 38, 3), PAVE, 0.2);
        const near = z > 200 && k === 0;
        const s: Style = near ? pick(r, ['glass', 'condo', 'glass']) : pick(r, ['walkup', 'warehouse', 'brownstone', 'house'] as Style[]);
        const f = near ? ri(r, 12, 24) : 3;
        if (s === 'house') {
          for (let q = 0; q < 3; q++) put(x + 2 + q * 10, z + 6, x + 10 + q * 10, z + 18, 10, (b) => house(b, x + 2 + q * 10, z + 6, x + 10 + q * 10, z + 18, r));
          for (let q = 0; q < 3; q++) put(x + 2 + q * 10, z + 22, x + 10 + q * 10, z + 34, 10, (b) => house(b, x + 2 + q * 10, z + 22, x + 10 + q * 10, z + 34, r));
        } else {
          put(x + 3, z + 3, x + 29, z + 18, floorsToHeight(s, f), (b) => building(b, s, x + 3, z + 3, x + (near ? 21 : 29), z + 18, f, r));
          put(x + 3, z + 20, x + 29, z + 35, 18, (b) => building(b, 'walkup', x + 3, z + 20, x + 29, z + 35, 4, r));
        }
      }
      for (let q = 0; q < 3; q++) tree(rr(r, -212, -192), z + rr(r, 0, 40), 0, 0.8, 0);
    }
    for (let i = 0; i < 260; i++) tree(rr(r, -640, -425), rr(r, -960, 700), r() < 0.3 ? 2 : 0, 1.15, 0);
    for (let i = 0; i < 40; i++) tree(rr(r, -330, -240), rr(r, 520, 690), 0, 1, 0);
  }

  // boxes for culling
  const chunks: Chunk[] = [];
  for (const c of map.values()) {
    if (!c.b.ni) continue;
    c.box = c.b.bounds();
    chunks.push(c);
  }
  // back to front does not matter with a depth buffer, but near first saves fill
  chunks.sort((a, b) => b.box[0] + b.box[2] - (a.box[0] + a.box[2]));
  yield 1;
  return { chunks, water, buildings, trees, parked, loops, lanes, nodes, siteBuilding, siteTop, lamps };
}
void shopBase;
