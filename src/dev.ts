/** Development scenes for checking models. Not part of the published game. */
import { makeEnv } from './gfx/env';
import { MeshBuilder, mat, PAT } from './gfx/mesh';
import { BOTTOMS, carMesh, HAIR, personMesh, planeMesh, SHOES, SKIN, TOPS, treeMesh, boatMesh, CARS } from './gfx/models/actors';
import { building, rngFrom, type Style } from './gfx/models/buildings';
import { KIND, Renderer } from './gfx/renderer';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w') ?? 1200);
const H = Number(q.get('h') ?? 900);
const c = document.getElementById('c') as HTMLCanvasElement;
c.width = W;
c.height = H;
const R = new Renderer(c, { preserve: true });
const b = new MeshBuilder();
const scene = q.get('s') ?? 'buildings';
const cam = { x: Number(q.get('x') ?? 0), z: Number(q.get('z') ?? 0), zoom: Number(q.get('zoom') ?? 4), w: W, h: H };
if (scene === 'buildings') {
  b.poly([[-200, -200], [200, -200], [200, 200], [-200, 200]], 0, mat(0xd9d5cb, { pat: PAT.PAVEMENT, cw: 3, ch: 3 }));
  const S: [Style, number, number][] = [
    ['brownstone', 20, 4], ['walkup', 16, 5], ['prewar', 17, 11], ['loft', 16, 6], ['slab', 18, 16], ['glass', 18, 22], ['deco', 19, 20], ['condo', 16, 13], ['warehouse', 21, 2], ['house', 9, 2], ['church', 12, 2], ['glass', 17, 18], ['slab', 18, 12], ['walkup', 14, 5], ['prewar', 16, 8],
  ];
  const row = 4;
  S.forEach(([s, w, f], i) => {
    const x = (i % row) * 28 - 50;
    const z = Math.floor(i / row) * 34 - 60;
    b.bld = i + 1;
    building(b, s, x, z, x + w, z + 17, f, rngFrom(100 + i * 7 + Number(q.get('seed') ?? 0)));
  });
  R.bounds = { x0: -110, z0: -110, x1: 110, z1: 110, h: 90 };
}
if (scene === 'actors') {
  b.poly([[-60, -60], [60, -60], [60, 60], [-60, 60]], 0, mat(0x8a8c8e));
  const kinds = ['sedan', 'cab', 'suv', 'van', 'bus', 'truck', 'limo', 'ev'] as const;
  kinds.forEach((k, i) => {
    const B = R.addBatch(R.model(carMesh(k)), KIND.RIGID, 4);
    B.add(-14 + i * 4, 0, 8, 0, 1, [k === 'cab' ? 0xf7c02b : CARS[i], 0x222222]);
    B.add(-14 + i * 4, 0, -2, Math.PI / 2, 1, [k === 'cab' ? 0xf7c02b : CARS[i + 3], 0xffffff]);
  });
  const P = R.addBatch(R.model(personMesh()), KIND.PERSON, 64);
  for (let i = 0; i < 24; i++) {
    P.add(-9 + (i % 8) * 1.5, 0, 14 + Math.floor(i / 8) * 1.8, 0.4, 1, [SKIN[i % 8], HAIR[i % 9], TOPS[i % 14], BOTTOMS[i % 7], SHOES[i % 5]], i, i < 8 ? 1 : 0.1, i < 8 ? 0 : [2, 3, 4, 6, 7, 0, 0, 0][i % 8], i % 8, i % 8, Math.floor(i / 3) % 7);
  }
  (['round', 'tall', 'pine', 'bush'] as const).forEach((k, i) => R.addBatch(R.model(treeMesh(k)), KIND.TREE, 2).add(-16 + i * 5, 0, 20, 0, 1, [0x4080ff]));
  R.bounds = { x0: -60, z0: -60, x1: 60, z1: 60, h: 20 };
}
if (scene === 'planes') {
  b.poly([[-120, -120], [120, -120], [120, 120], [-120, 120]], 0, mat(0x8a8c8e));
  R.addBatch(R.model(planeMesh('narrow')), KIND.RIGID, 2).add(0, 0, 0, 0.3, 1, [0x2f5fa8, 0xf0b43c]);
  R.addBatch(R.model(planeMesh('wide')), KIND.RIGID, 2).add(-52, 0, 10, 0.3, 1, [0xb8333a, 0x2b2f36]);
  R.addBatch(R.model(planeMesh('prop')), KIND.RIGID, 2).add(40, 0, 0, 0.3, 1, [0x2b8a6a, 0xffffff]);
  (['ferry', 'sail', 'tug'] as const).forEach((k, i) => R.addBatch(R.model(boatMesh(k)), KIND.RIGID, 2).add(50 + i * 14, 0, 40, 0.3, 1, [0xe2703a]));
  R.bounds = { x0: -120, z0: -120, x1: 120, z1: 120, h: 40 };
}
if (scene === 'landmarks') {
  b.poly([[-200, -200], [260, -200], [260, 260], [-200, 260]], 0, mat(0xd9d5cb, { pat: PAT.PAVEMENT, cw: 3, ch: 3 }));
  const L = await import('./gfx/models/landmarks');
  L.empireState(b, -40, -60);
  L.chrysler(b, 0, -60);
  L.oneWorldTrade(b, 40, -60);
  L.rockefeller(b, 90, -60);
  L.grandCentral(b, 140, -60);
  L.unitedNations(b, 180, -60);
  L.citigroup(b, -60, 0);
  L.parkTower(b, -30, 0);
  L.woolworth(b, 0, 0);
  L.stockExchange(b, 40, 0);
  L.stPatricks(b, 80, 0);
  L.arena(b, 125, 0);
  L.guggenheim(b, 165, 0);
  L.washingtonArch(b, -40, 50);
  L.statueOfLiberty(b, 0, 60);
  L.ferrisWheel(b, 40, 60);
  L.stadium(b, 100, 70);
  L.oculus(b, 150, 50);
  L.vessel(b, 185, 50);
  L.controlTower(b, 150, 90);
  L.terminal(b, -80, 0, 110, 128);
  L.hangar(b, 20, 110, 50, 130, 0x3a6ea5);
  L.containerPort(b, 80, 130);
  L.carrier(b, -40, 160);
  R.bounds = { x0: -120, z0: -120, x1: 220, z1: 200, h: 200 };
}
if (scene === 'bridges') {
  b.poly([[-300, -200], [360, -200], [360, 260], [-300, 260]], -1, mat(0x3aa0b8, { pat: PAT.WATER }));
  const L = await import('./gfx/models/landmarks');
  L.suspensionBridge(b, -100, 140, 0, { w: 13, deck: 13, tower: 42, towers: [-25, 65], stone: true, c: 0x9a8468, ramp: 80 });
  L.suspensionBridge(b, -100, 140, -70, { w: 13, deck: 13, tower: 46, towers: [-30, 70], c: 0x5f87a6, ramp: 80 });
  L.trussBridge(b, -100, 140, 70, 13, 13, 80, 0xb7a78c);
  R.bounds = { x0: -120, z0: -120, x1: 220, z1: 200, h: 60 };
}
if (scene === 'city') {
  const { buildCity } = await import('./city/build');
  const t0 = performance.now();
  const g = buildCity();
  let r = g.next();
  while (!r.done) r = g.next();
  const d = r.value;
  let nv = d.water.nv;
  R.addMesh(d.water, { shadow: false });
  for (const c of d.chunks) {
    nv += c.b.nv;
    R.addMesh(c.b, { box: c.box });
  }
  console.warn('city', Math.round(performance.now() - t0), 'ms', nv, 'verts', d.buildings.length, 'buildings', d.trees.length, 'trees', d.lanes.length, 'lanes', d.parked.length, 'parked', d.chunks.length, 'chunks');
  const T = (['round', 'tall', 'pine', 'bush'] as const).map((k) => R.addBatch(R.model(treeMesh(k)), KIND.TREE, 6000));
  for (const t of d.trees) T[t.k].add(t.x, t.y, t.z, t.a * 6, t.s, [(Math.floor(t.a * 255) << 16) | (Math.floor(t.b * 255) << 8)]);
  const C = (['sedan', 'cab', 'suv', 'van', 'bus', 'truck', 'limo', 'ev'] as const).map((k) => R.addBatch(R.model(carMesh(k)), KIND.RIGID, 3000));
  for (const p of d.parked) C[p.k].add(p.x, 0.05, p.z, p.yaw, 1, [CARS[p.c], 0x333333]);
  const rnd = rngFrom(5);
  for (const l of d.lanes) for (let s = rnd() * 40; s < l.len; s += 14 + rnd() * 60) {
    let i = 0;
    while (i < l.s.length - 2 && l.s[i + 1] < s) i++;
    const f = (s - l.s[i]) / (l.s[i + 1] - l.s[i]);
    const q = (k: number) => l.p[i * 3 + k] + (l.p[i * 3 + 3 + k] - l.p[i * 3 + k]) * f;
    const taxi = rnd() < l.taxi;
    C[taxi ? 1 : rnd() < 0.08 ? 4 : rnd() < 0.5 ? 0 : 2].add(q(0), q(1), q(2), Math.atan2(l.p[i * 3 + 3] - l.p[i * 3], l.p[i * 3 + 5] - l.p[i * 3 + 2]), 1, [taxi ? 0xf7c02b : CARS[Math.floor(rnd() * 12)], 0x222222]);
  }
  R.bounds = { x0: -500, z0: -950, x1: 1300, z1: 930, h: 200 };
}
R.addMesh(b);
const env = makeEnv({ t: Number(q.get('t') ?? 0.5), week: Number(q.get('week') ?? 24), snow: Number(q.get('snow') ?? 0) });
R.render(cam, env, 3);
R.render(cam, env, 3);
document.title = `ready ${b.nv}`;
