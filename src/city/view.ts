/** The living city: camera, touch, traffic, people, boats, planes, pins and effects on one canvas. */
import { LOGO_GLYPHS, type Glyph } from '../data/glyphs';
import { makeEnv } from '../gfx/env';
import { BOTTOMS, boatMesh, carMesh, farCar, farTree, HAIR, planeMesh, SHOES, SKIN, TOPS, treeMesh, walkerMesh } from '../gfx/models/actors';
import { rngFrom } from '../gfx/models/buildings';
import { type Batch, C45, type Cam, COS30, KIND, KY, project, Renderer, type StaticMesh, unproject } from '../gfx/renderer';
import { Atlas, inkOn, LOGO_SLOTS, PIN_H, PIN_W } from './atlas';
import { type BuildingInfo, buildCity, type CityData, type Loop } from './build';
import { buildGifts, GIFTS, giftId, HEART_SLOT, NAME_SLOT, type Owner } from './gifts';
import { AREAS, type AreaId, SITE, SITES } from './grid';
import { CAR_KINDS, Traffic } from './traffic';
import { buildUnits, type UnitLook } from './units';

export interface Brand {
  /** stable key, for example the company id */
  id: string;
  color: number;
  glyph: Glyph;
}
export interface Pin {
  site: string;
  /** brand id, or a stock pin such as 'lease', 'lot', 'bank', 'home', 'crane' */
  icon: string;
  brand?: string;
  badge?: 'alert' | 'good' | 'build' | 'event' | 'star' | 'pays';
  mine?: boolean;
  /** 0 hidden first when zoomed out ... 2 always visible */
  rank: 0 | 1 | 2;
  dim?: boolean;
}
export interface WorldLook {
  brands: Brand[];
  units: UnitLook[];
  pins: Pin[];
  /** share of yellow cabs that belong to the player and their colour */
  cabs: { share: number; color: number; accent: number };
  /** planes at the gates: livery colours */
  gates: { color: number; accent: number }[];
  /** what the player gave to the city, and the name and colours for it */
  gifts: string[];
  owner: Owner;
  week: number;
  weather: 'clear' | 'cloud' | 'rain' | 'snow';
}
interface PinState extends Pin {
  x: number;
  y: number;
  z: number;
  s: number;
  v: number;
  born: number;
  sx: number;
  sy: number;
  shown: number;
  bounce: number;
  /** 1 on its own, lower while it stands in the way of a more important sign */
  room: number;
}
interface Fx {
  kind: 'coin' | 'text' | 'balloons' | 'confetti' | 'ring' | 'shine';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  text?: string;
  color?: number;
  rot?: number;
}
interface Walker {
  loop: Loop | null;
  s: number;
  dir: number;
  v: number;
  o: number;
  ph: number;
  cols: number[];
  scale: number;
}

const DAY_START = 0.36;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const outBack = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class CityView {
  r: Renderer;
  cam: Cam = { x: 150, z: 40, zoom: 2.6, w: 390, h: 844, oy: 0 };
  atlas: Atlas;
  data!: CityData;
  ready = false;
  running = false;
  reduced = false;
  onTap: (site: string | null) => void = () => {};
  onMove: () => void = () => {};
  /** fixed time of day, or null to let the day drift */
  hold: number | null = null;
  /** another weather than that of the week, for special evenings */
  sky: WorldLook['weather'] | null = null;
  /** snow on roofs and streets, on its way to what the weather brings; below zero before the first picture */
  private white = -1;
  private clock: { a: number; b: number; t: number; d: number; free: boolean } | null = null;
  private raf = 0;
  private last = 0;
  private time = 0;
  private dayT = DAY_START;
  private look: WorldLook | null = null;
  private pins = new Map<string, PinState>();
  private units: StaticMesh | null = null;
  private info = new Map<number, BuildingInfo>();
  private slots = new Map<string, number>();
  private brandSig = new Map<string, string>();
  private traffic!: Traffic;
  /** near and far models */
  private cars!: [Batch[], Batch[]];
  private treeB!: [Batch[], Batch[]];
  private walk!: Batch;
  private boats!: Batch[];
  private planes!: Batch[];
  private walkers: Walker[] = [];
  private fx: Fx[] = [];
  private heights!: Float32Array;
  private hVel!: Float32Array;
  private hTarget!: Float32Array;
  private rise = -1;
  private given: string[] = [];
  private cleared: { x: number; z: number; r: number }[] = [];
  private focus: string | null = null;
  private fly: { t: number; d: number; x0: number; z0: number; k0: number; x1: number; z1: number; k1: number; done?: () => void } | null = null;
  private vel = { x: 0, z: 0 };
  private oyT = 0;
  private weekFx: { t: number; d: number; from: number; onDay?: (d: number) => void; day: number; done?: () => void } | null = null;
  private speed = 1;
  private atlasV = -1;
  private camSig = '';
  private rnd = rngFrom(31);
  private dpr = 2;
  /** frame times of the last second, and the step down that is being tried */
  private pace = { t: 0, n: 0, tried: null as { dpr: number; avg: number } | null, done: false };
  private idle = 0;
  private filter: ((p: Pin) => boolean) | null = null;
  private labels = new Map<AreaId, { x: number; z: number; w: number; h: number }>();

  constructor(
    public canvas: HTMLCanvasElement,
    font: string,
  ) {
    this.r = new Renderer(canvas, { shadow: 2048, preserve: __DEV__ });
    this.r.bounds = { x0: -520, z0: -960, x1: 1300, z1: 930, h: 200 };
    this.atlas = new Atlas(font);
    for (const a of Object.values(AREAS)) {
      const s = SITES.filter((q) => q.area === a.id);
      const x = s.reduce((t, q) => t + q.x, 0) / s.length;
      const z = s.reduce((t, q) => t + q.z, 0) / s.length;
      this.labels.set(a.id, { x, z, w: this.atlas.label(`l:${a.id}`, a.name), h: 24 });
    }
    this.bind();
    this.r.onRestore = () => this.upload();
  }

  /** Build the city in slices so that the loading bar can move. */
  async load(progress: (p: number) => void) {
    const g = buildCity();
    let t = performance.now();
    let s = g.next();
    while (!s.done) {
      progress(s.value * 0.9);
      if (performance.now() - t > 24) {
        await new Promise((r) => setTimeout(r));
        t = performance.now();
      }
      s = g.next();
    }
    this.data = s.value;
    for (const b of this.data.buildings) this.info.set(b.id, b);
    const n = 4096;
    this.heights = new Float32Array(n).fill(1);
    this.hVel = new Float32Array(n);
    this.hTarget = new Float32Array(n).fill(1);
    this.traffic = new Traffic(this.data.lanes, this.data.nodes, 1150);
    for (let i = 0; i < 240; i++) this.traffic.step(0.05);
    const r = this.rnd;
    for (let i = 0; i < 230; i++) {
      this.walkers.push({
        loop: null, s: 0, dir: r() < 0.5 ? 1 : -1, v: 1.5 + r() * 1.1, o: (r() - 0.5) * 1.7, ph: r() * 6,
        cols: [SKIN[Math.floor(r() * SKIN.length)], HAIR[Math.floor(r() * HAIR.length)], TOPS[Math.floor(r() * TOPS.length)], BOTTOMS[Math.floor(r() * BOTTOMS.length)], SHOES[0]], scale: 1.12 + r() * 0.16,
      });
    }
    this.upload();
    progress(1);
    this.ready = true;
  }

  private upload() {
    const R = this.r;
    const d = this.data;
    R.addMesh(d.water, { shadow: false });
    for (const c of d.chunks) R.addMesh(c.b, { box: c.box });
    const trees = (make: typeof treeMesh) => (['round', 'tall', 'pine', 'bush'] as const).map((k, i) => R.addBatch(R.model(make(k)), KIND.TREE, i === 0 ? 2600 : 900));
    const cars = (make: typeof carMesh) => CAR_KINDS.map((k) => R.addBatch(R.model(make(k)), KIND.RIGID, k === 'sedan' || k === 'cab' || k === 'suv' || k === 'ev' ? 700 : 160));
    this.treeB = [trees(treeMesh), trees(farTree)];
    this.cars = [cars(carMesh), cars(farCar)];
    this.walk = R.addBatch(R.model(walkerMesh()), KIND.PERSON, 260);
    this.boats = (['ferry', 'sail', 'tug'] as const).map((k) => R.addBatch(R.model(boatMesh(k)), KIND.RIGID, 12));
    this.planes = (['narrow', 'wide', 'prop'] as const).map((k) => R.addBatch(R.model(planeMesh(k)), KIND.RIGID, 14));
    this.atlasV = -1;
    this.camSig = '';
    this.units = null;
    if (this.look) this.rebuildUnits(this.look);
    R.bldDirty = true;
  }

  // ---------- world state from the game ----------
  slotOf(id: string): number {
    return this.slots.get(id) ?? 0;
  }
  setWorld(w: WorldLook) {
    const prev = this.look;
    this.look = w;
    for (const id of [...this.slots.keys()]) if (!w.brands.some((b) => b.id === id)) this.slots.delete(id);
    for (const b of w.brands) {
      if (!this.slots.has(b.id)) {
        const used = new Set(this.slots.values());
        let s = 0;
        while (used.has(s) && s < LOGO_SLOTS - 1) s++;
        this.slots.set(b.id, s);
      }
      const sig = `${b.color}|${b.glyph}`;
      if (this.brandSig.get(b.id) !== sig) {
        this.brandSig.set(b.id, sig);
        this.atlas.brandPin(`brand:${b.id}`, b.color, b.glyph);
      }
      const at = `${this.slots.get(b.id)}|${b.glyph}`;
      if (this.brandSig.get(`slot:${b.id}`) !== at) {
        this.brandSig.set(`slot:${b.id}`, at);
        this.atlas.logo(this.slots.get(b.id)!, b.glyph);
      }
    }
    if (!this.brandSig.has('heart')) {
      this.brandSig.set('heart', '1');
      this.atlas.logo(HEART_SLOT, 'heart');
    }
    if (w.gifts.includes('stadium') && this.brandSig.get('name') !== w.owner.name) {
      this.brandSig.set('name', w.owner.name);
      this.atlas.nameSign(NAME_SLOT, w.owner.name);
    }
    this.r.rects.set(this.atlas.rects);
    this.makeRoom(w.gifts, !!prev);
    const sig = (q: WorldLook | null) => (q ? JSON.stringify([q.units, q.brands, q.gifts, q.gifts.length ? q.owner : 0]) : '');
    if (sig(prev) !== sig(w) || !this.units) this.rebuildUnits(w);
    this.traffic.brandShare = w.cabs.share;
    this.traffic.brandColor = w.cabs.color;
    this.traffic.brandAccent = w.cabs.accent;
    const seen = new Set<string>();
    for (const p of w.pins) {
      seen.add(p.site);
      const s = SITE[p.site];
      if (!s) continue;
      const old = this.pins.get(p.site);
      const y = this.topOf(p.site);
      if (old) {
        if (old.icon !== p.icon || old.brand !== p.brand) old.bounce = 1;
        Object.assign(old, p, { y });
        old.brand = p.brand;
        old.badge = p.badge;
        old.dim = p.dim;
        old.mine = p.mine;
      } else this.pins.set(p.site, { ...p, x: s.x, y, z: s.z, s: 0, v: 0, born: this.time + Math.random() * 0.35, sx: 0, sy: 0, shown: 1, bounce: 0, room: 1 });
    }
    for (const k of [...this.pins.keys()]) if (!seen.has(k)) this.pins.delete(k);
  }
  private topOf(site: string): number {
    const u = this.look?.units.find((q) => q.site === site);
    if (u?.industry === 'hotel') return 8 + (Math.max(4, Math.min(15, Math.round(u.size / 8) + 1)) * 3.5 + 6) * Math.max(0.15, u.progress);
    if (u?.industry === 'taxi') return 11;
    const id = this.data.siteBuilding[site];
    return this.data.siteTop[site] ?? this.info.get(id)?.h ?? 4;
  }
  /** Old buildings go down where a gift stands, and the gift grows out of the ground. */
  private makeRoom(ids: string[], grow: boolean) {
    if (ids.join() === this.given.join()) return;
    this.cleared = [];
    for (const id of ids) {
      const p = GIFTS[id];
      if (!p) continue;
      if (p.clear) this.cleared.push({ x: p.x, z: p.z, r: p.clear });
      this.heights[giftId(id)] = grow && !this.given.includes(id) && !this.reduced ? 0 : 1;
    }
    this.given = [...ids];
    this.upright();
    if (!grow) for (const b of this.data.buildings) this.heights[b.id] = this.hTarget[b.id];
    this.camSig = '';
    this.sendHeights();
  }
  /** Every building at its full height, except those that made room for a gift. */
  private upright() {
    this.hTarget.fill(1);
    for (const id of this.given) for (const o of GIFTS[id]?.out ?? []) this.hTarget[o] = 0;
  }
  private sendHeights() {
    const b = this.r.bld;
    for (let i = 0; i < 4096; i++) b[i * 4] = this.heights[i];
    this.r.bldDirty = true;
  }
  private rebuildUnits(w: WorldLook) {
    if (this.units) this.r.removeMesh(this.units);
    const lots = SITES.filter((s) => s.kind === 'lot' || s.kind === 'garage').map((s) => s.id);
    const units = w.units.map((u) => ({ ...u, logo: this.slotOf(String(u.logo)) }));
    const b = buildUnits(units, this.info, this.data.siteBuilding, this.data.siteTop, lots);
    buildGifts(b, w.gifts, w.owner);
    this.units = b.ni ? this.r.addMesh(b) : null;
  }
  setFilter(f: ((p: Pin) => boolean) | null) {
    this.filter = f;
  }

  // ---------- camera ----------
  resize(w: number, h: number, dpr: number) {
    this.cam.w = w;
    this.cam.h = h;
    this.dpr = dpr;
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.camSig = '';
  }
  minZoom() {
    return Math.max(0.78, this.cam.h / 900);
  }
  /** Move the visual centre up when a sheet covers the lower part of the screen. */
  setInset(px: number) {
    this.oyT = -px / 2;
  }
  flyTo(x: number, z: number, zoom: number, d = 0.9, done?: () => void) {
    if (this.reduced) d = 0.01;
    this.vel.x = this.vel.z = 0;
    this.fly = { t: 0, d, x0: this.cam.x, z0: this.cam.z, k0: this.cam.zoom, x1: x, z1: z, k1: zoom, done };
  }
  /** Show several places at once, between two bars that cover the top and the bottom of the screen. */
  overlook(sites: string[], top: number, bottom: number) {
    const at = sites.map((id) => SITE[id]).filter(Boolean);
    if (!at.length) return;
    const c = this.cam;
    const lo = this.minZoom() * 1.03;
    const W = c.w - 96;
    const H = c.h - top - bottom - PIN_H - 24;
    let p = at.map((s) => [(s.x - s.z) * C45, (s.x + s.z) * KY - this.topOf(s.id) * COS30]);
    const box = () => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))];
    let [u0, u1, v0, v1] = box();
    if ((u1 - u0) * lo > W || (v1 - v0) * lo > H) {
      // they stand too far apart for one picture: show the part of the city with most of them
      const all = p;
      for (const [a, b] of all) {
        const near = all.filter(([u, v]) => Math.abs(u - a) * lo < W / 2 && Math.abs(v - b) * lo < H / 2);
        if (p === all || near.length > p.length) p = near;
      }
      [u0, u1, v0, v1] = box();
    }
    const zoom = clamp(Math.min(W / (u1 - u0 + 1), H / (v1 - v0 + 1)), lo, at.length > 1 ? 3 : 4.2);
    const u = (u0 + u1) / 2 / C45;
    // the pins stand above their places, so the middle moves down a little
    const v = ((v0 + v1) / 2 - PIN_H / 2 / zoom + (bottom - top) / 2 / zoom) / KY;
    this.flyTo((v + u) / 2, (v - u) / 2, zoom, 1.5);
  }
  /** These pins hop and send out rings until somebody taps them. */
  beckon(sites: string[]) {
    this.calls = new Set(sites);
  }
  /** places that Ruth points at */
  calls = new Set<string>();
  /** Fly to a place and lower the buildings that stand in front of it. */
  focusSite(site: string | null, zoom = 5.2) {
    this.focus = site;
    this.upright();
    if (!site) return;
    const s = SITE[site];
    if (!s) return;
    const own = this.data.siteBuilding[site];
    const top = this.topOf(site);
    const tall = top > 40;
    const px = s.x;
    const pz = s.z;
    for (const b of this.data.buildings) {
      if (b.id === own || b.h < 7) continue;
      const reach = b.h * 1.2247;
      const pad = tall ? 2 : 11;
      let hit = false;
      for (let k = 0; k <= 12 && !hit; k++) {
        const t = (k / 12) * reach;
        if (t < 6) continue;
        const X = px + t;
        const Z = pz + t;
        hit = X > b.x0 - pad && X < b.x1 + pad && Z > b.z0 - pad && Z < b.z1 + pad;
      }
      if (hit) this.hTarget[b.id] = Math.min(1, Math.max(0.05, 4 / b.h));
    }
    const lift = tall ? top * 0.62 : top * 0.4;
    this.flyTo(px + 0 - (lift * COS30) / (KY * 2), pz - (lift * COS30) / (KY * 2), tall ? Math.min(zoom, 3.4) : zoom);
  }
  private clampCam(soft: number) {
    const c = this.cam;
    const B = { x0: -110, x1: 930, z0: -560, z1: 760 };
    const pull = (v: number, a: number, b: number) => (v < a ? a + (v - a) * soft : v > b ? b + (v - b) * soft : v);
    c.x = pull(c.x, B.x0, B.x1);
    c.z = pull(c.z, B.z0, B.z1);
    const u = c.x - c.z;
    const v = c.x + c.z;
    const u2 = pull(u, -780, 900);
    const v2 = pull(v, -560, 1480);
    c.x = (u2 + v2) / 2;
    c.z = (v2 - u2) / 2;
  }

  private bind() {
    const el = this.canvas;
    const pts = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0, t: 0 };
    let moved = false;
    let lastTap = { x: 0, y: 0, t: 0 };
    let pinch = 0;
    let hist: { x: number; y: number; t: number }[] = [];
    const pan = (dx: number, dy: number) => {
      const a = dx / (C45 * this.cam.zoom);
      const b = dy / (KY * this.cam.zoom);
      this.cam.x -= (a + b) / 2;
      this.cam.z -= (b - a) / 2;
    };
    const zoomAt = (x: number, y: number, k: number) => {
      const c = this.cam;
      const before = unproject(c, x, y);
      const lo = this.minZoom();
      let z = c.zoom * k;
      if (z < lo) z = lo - (lo - z) * 0.35;
      if (z > 11) z = 11 + (z - 11) * 0.35;
      c.zoom = clamp(z, lo * 0.86, 12.5);
      const after = unproject(c, x, y);
      c.x += before[0] - after[0];
      c.z += before[1] - after[1];
    };
    const pos = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    el.addEventListener('pointerdown', (e) => {
      if (!this.ready) return;
      el.setPointerCapture?.(e.pointerId);
      const p = pos(e);
      pts.set(e.pointerId, p);
      this.vel.x = this.vel.z = 0;
      this.fly = null;
      this.idle = 0;
      if (pts.size === 1) {
        // the time of the touch itself: on a busy phone the page hears of it later
        start = { ...p, t: e.timeStamp };
        moved = false;
        hist = [{ ...p, t: e.timeStamp }];
      } else {
        moved = true;
        const [a, b] = [...pts.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    el.addEventListener('pointermove', (e) => {
      const o = pts.get(e.pointerId);
      if (!o) return;
      const p = pos(e);
      this.idle = 0;
      if (pts.size === 1) {
        if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > 9) {
          moved = true;
          o.x = p.x;
          o.y = p.y;
        }
        if (moved) pan(p.x - o.x, p.y - o.y);
        hist.push({ ...p, t: e.timeStamp });
        if (hist.length > 8) hist.shift();
        if (moved) {
          o.x = p.x;
          o.y = p.y;
        }
      } else if (pts.size === 2) {
        const before = [...pts.values()];
        const mx = (before[0].x + before[1].x) / 2;
        const my = (before[0].y + before[1].y) / 2;
        o.x = p.x;
        o.y = p.y;
        const now = [...pts.values()];
        const nx = (now[0].x + now[1].x) / 2;
        const ny = (now[0].y + now[1].y) / 2;
        const d = Math.hypot(now[0].x - now[1].x, now[0].y - now[1].y);
        pan(nx - mx, ny - my);
        if (pinch > 0) zoomAt(nx, ny, d / pinch);
        pinch = d;
      }
      this.clampCam(0.82);
    });
    const up = (e: PointerEvent) => {
      const o = pts.get(e.pointerId);
      if (!o) return;
      const p = pos(e);
      pts.delete(e.pointerId);
      const now = e.timeStamp;
      if (pts.size === 1) {
        const q = [...pts.values()][0];
        hist = [{ ...q, t: now }];
        return;
      }
      if (pts.size) return;
      if (!moved && now - start.t < 420) {
        if (now - lastTap.t < 280 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 34 && !this.hit(p.x, p.y)) {
          const [x, z] = unproject(this.cam, p.x, p.y);
          const k = this.cam.zoom > 6 ? 2.6 : this.cam.zoom * 1.9;
          this.flyTo((x + this.cam.x) / 2, (z + this.cam.z) / 2, clamp(k, 1, 9), 0.4);
          lastTap.t = 0;
          return;
        }
        lastTap = { ...p, t: now };
        this.onTap(this.hit(p.x, p.y));
        return;
      }
      const a = hist.find((h) => now - h.t < 90) ?? hist[0];
      const dt = Math.max(16, now - a.t) / 1000;
      if (moved && now - (hist[hist.length - 1]?.t ?? 0) < 60) {
        const vx = (p.x - a.x) / dt;
        const vy = (p.y - a.y) / dt;
        const A = vx / (C45 * this.cam.zoom);
        const B = vy / (KY * this.cam.zoom);
        this.vel.x = -(A + B) / 2;
        this.vel.z = -(B - A) / 2;
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const r = el.getBoundingClientRect();
        zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0014));
        this.clampCam(0.9);
      },
      { passive: false },
    );
  }

  /** What lies on top: the open place, those that Ruth points at, the player's own, then all others. */
  private level(p: PinState): number {
    return p.site === this.focus ? 3 : this.calls.has(p.site) ? 2 : p.mine ? 1 : 0;
  }
  /** Which pin or place is under a finger? */
  private hit(x: number, y: number): string | null {
    let best: string | null = null;
    let bd = 32;
    for (const p of this.pins.values()) {
      if (p.s < 0.4 || p.shown < 0.4) continue;
      const k = this.pinScale(p);
      const cy = p.sy - (PIN_H - 25) * k;
      // between two signs that overlap, the more important one gets the tap
      const d = Math.hypot(p.sx - x, (cy - y) * 0.92) - (this.level(p) ? 9 : 0) + (1 - p.room) * 16;
      if (d < bd) {
        bd = d;
        best = p.site;
      }
    }
    if (best) return best;
    // the building or lot itself
    const L = this.data;
    for (const p of this.pins.values()) {
      const id = L.siteBuilding[p.site];
      const b = this.info.get(id);
      const s = SITE[p.site];
      if (!b) {
        const [sx, sy] = project(this.cam, s.x, 2, s.z);
        if (s.kind !== 'home' && Math.hypot(sx - x, sy - y) < 11 * this.cam.zoom && this.cam.zoom > 2.4) return p.site;
        continue;
      }
      if (this.cam.zoom < 2.4) continue;
      const [ax] = project(this.cam, b.x0, 0, b.z1);
      const [bx] = project(this.cam, b.x1, 0, b.z0);
      const [, ay] = project(this.cam, b.x0, b.h, b.z0);
      const [, by] = project(this.cam, b.x1, 0, b.z1);
      if (x > ax && x < bx && y > ay && y < by) return p.site;
    }
    return null;
  }
  private pinScale(p: PinState): number {
    const z = this.cam.zoom;
    const base = clamp(0.5 + (z - 0.8) * 0.26, 0.56, 1);
    return base * (this.focus === p.site ? 1.22 : 1);
  }
  /** Screen position of a place, for DOM overlays. */
  screenOf(site: string): [number, number] {
    const s = SITE[site];
    return project(this.cam, s.x, this.topOf(site), s.z);
  }

  // ---------- effects ----------
  money(site: string, amount: string, good = true, delay = 0) {
    const s = SITE[site];
    if (!s) return;
    const y = this.topOf(site);
    this.fx.push({ kind: 'text', x: s.x, y, z: s.z, vx: 0, vy: 34, t: -delay, life: 1.5, text: amount, color: good ? 0x8ff0a8 : 0xff9a8c });
    if (good && !this.reduced) for (let i = 0; i < 4; i++) this.fx.push({ kind: 'coin', x: s.x, y, z: s.z, vx: (Math.random() - 0.5) * 90, vy: 110 + Math.random() * 70, t: -delay - i * 0.03, life: 0.95 });
    const p = this.pins.get(site);
    if (p) setTimeout(() => (p.v += 5), delay * 1000);
  }
  celebrate(site: string) {
    const s = GIFTS[site] ?? SITE[site];
    if (!s) return;
    const y = GIFTS[site]?.top ?? this.topOf(site);
    this.fx.push({ kind: 'balloons', x: s.x, y, z: s.z, vx: 0, vy: 0, t: 0, life: 7 });
    if (this.reduced) return;
    this.fx.push({ kind: 'ring', x: s.x, y, z: s.z, vx: 0, vy: 0, t: 0, life: 0.7 });
    const cols = [0xe0524a, 0x3f8ad0, 0xf2bd3e, 0x58ab6d, 0x8a6cc0, 0xffffff];
    for (let i = 0; i < 46; i++) this.fx.push({ kind: 'confetti', x: s.x, y: y + 4, z: s.z, vx: (Math.random() - 0.5) * 260, vy: 160 + Math.random() * 190, t: -Math.random() * 0.08, life: 1.7 + Math.random() * 0.6, color: cols[i % 6], rot: Math.random() * 6 });
  }
  /** One week passes: a single sweep from today through the night to a new morning. */
  playWeek(d: number, onDay?: (day: number) => void): Promise<void> {
    return new Promise((res) => {
      this.weekFx = { t: 0, d: this.reduced ? 0.5 : d, from: this.dayT, onDay, day: -1, done: res };
    });
  }
  newDay() {
    this.dayT = DAY_START;
  }
  /** Turns the clock to another time of day, always forwards. Null leads to the next morning, and from there the day runs by itself. */
  light(to: number | null, d = 1.8) {
    const a = this.hold ?? this.dayT;
    this.dayT = DAY_START;
    this.clock = { a, b: a + (((((to ?? DAY_START) - a) % 1) + 1) % 1), t: 0, d: this.reduced ? 0.01 : Math.max(0.01, d), free: to === null };
  }
  /** Buildings grow out of the ground, nearest first. */
  intro() {
    if (this.reduced) return;
    this.rise = 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (t: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.frame(t);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private frame(now: number) {
    const raw = (now - this.last) / 1000;
    this.idle += raw;
    // half rate after a while without touches saves battery
    if (this.idle > 25 && raw < 1 / 40 && !this.weekFx && !this.fly) return;
    this.last = now;
    const dt = Math.min(0.05, Math.max(0.001, raw));
    if (this.idle < 20) this.measure(raw);
    this.update(dt);
    this.draw();
  }
  /**
   * Fewer pixels when the phone cannot keep up. A step that does not help is taken back:
   * in low power mode phones draw 30 frames a second whatever we do, and a blurry city would be no use.
   */
  private measure(raw: number) {
    const p = this.pace;
    if (p.done || raw > 0.2) return;
    p.t += raw;
    if (++p.n < 60) return;
    const avg = p.t / p.n;
    p.t = p.n = 0;
    if (p.tried) {
      if (avg > p.tried.avg * 0.92) {
        this.resize(this.cam.w, this.cam.h, p.tried.dpr);
        p.done = true;
      }
      p.tried = null;
    } else if (avg > 1 / 48 && this.dpr > 1.6) {
      p.tried = { dpr: this.dpr, avg };
      this.resize(this.cam.w, this.cam.h, Math.max(1.6, this.dpr * 0.8));
    }
  }

  update(dt: number) {
    this.time += dt;
    const c = this.cam;
    if (this.fly) {
      const f = this.fly;
      f.t = Math.min(1, f.t + dt / f.d);
      const e = ease(f.t);
      c.x = f.x0 + (f.x1 - f.x0) * e;
      c.z = f.z0 + (f.z1 - f.z0) * e;
      const dist = Math.hypot(f.x1 - f.x0, f.z1 - f.z0);
      const dip = Math.min(0.42, dist / 900) * Math.sin(Math.PI * e);
      c.zoom = Math.exp(Math.log(f.k0) + (Math.log(f.k1) - Math.log(f.k0)) * e) * (1 - dip);
      if (f.t >= 1) {
        this.fly = null;
        f.done?.();
      }
    } else {
      const k = Math.exp(-3.4 * dt);
      c.x += this.vel.x * dt;
      c.z += this.vel.z * dt;
      this.vel.x *= k;
      this.vel.z *= k;
      const lo = this.minZoom();
      if (c.zoom < lo) c.zoom += (lo - c.zoom) * Math.min(1, dt * 12);
      if (c.zoom > 11) c.zoom += (11 - c.zoom) * Math.min(1, dt * 12);
      this.clampCam(1 - Math.min(1, dt * 11));
    }
    c.oy = (c.oy ?? 0) + (this.oyT - (c.oy ?? 0)) * Math.min(1, dt * 9);
    if (Math.abs(this.oyT - c.oy) < 0.3) c.oy = this.oyT;

    const snow = this.lying();
    this.white += (snow - this.white) * (this.white < 0 ? 1 : Math.min(1, dt * 1.7));
    // time of day
    if (this.clock) {
      const w = this.clock;
      w.t = Math.min(1, w.t + dt / w.d);
      this.hold = w.a + (w.b - w.a) * ease(w.t);
      if (w.t >= 1) {
        if (w.free) this.hold = null;
        this.clock = null;
      }
    }
    if (this.weekFx) {
      const w = this.weekFx;
      w.t = Math.min(1, w.t + dt / w.d);
      const e = w.t < 0.12 ? (w.t / 0.12) ** 2 * 0.06 : w.t > 0.86 ? 0.94 + (1 - (1 - (w.t - 0.86) / 0.14) ** 2) * 0.06 : 0.06 + ((w.t - 0.12) / 0.74) * 0.88;
      this.dayT = w.from + (1 + DAY_START - w.from) * e;
      const day = Math.min(6, Math.floor(w.t * 7));
      if (day !== w.day) {
        w.day = day;
        w.onDay?.(day);
      }
      this.speed = 1 + 5 * Math.sin(Math.PI * w.t);
      if (w.t >= 1) {
        this.weekFx = null;
        this.dayT = DAY_START;
        this.speed = 1;
        w.done?.();
      }
    } else {
      // while you plan, the day slowly moves on and then stays in the evening
      if (this.dayT < 0.885) this.dayT += dt * (this.dayT > 0.72 ? 0.0011 : 0.0017);
    }

    this.traffic.step(dt, this.speed);
    this.animateHeights(dt);
    this.updateWalkers(dt * Math.min(3, this.speed));
    for (const p of this.pins.values()) {
      const vis = this.filter && !this.filter(p) ? 0 : p.rank === 0 ? clamp((c.zoom - 1.25) * 3.2, 0, 1) : p.rank === 1 ? clamp((c.zoom - 0.82) * 5, 0, 1) : 1;
      p.shown += (vis - p.shown) * Math.min(1, dt * 10);
      const target = this.time > p.born ? 1 : 0;
      p.v += ((target - p.s) * 260 - p.v * 17) * dt;
      p.s += p.v * dt;
      if (p.bounce > 0) {
        p.v += 9;
        p.bounce = 0;
      }
    }
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.life);
    this.onMove();
  }

  private animateHeights(dt: number) {
    const H = this.heights;
    let dirty = false;
    if (this.rise >= 0) {
      this.rise += dt;
      for (const b of this.data.buildings) {
        const d = Math.hypot((b.x0 + b.x1) / 2 - this.cam.x, (b.z0 + b.z1) / 2 - this.cam.z);
        const t = clamp((this.rise - d * 0.0021 - 0.1) / 0.75, 0, 1);
        H[b.id] = Math.min(this.hTarget[b.id], 1) * (t <= 0 ? 0.001 : outBack(t));
      }
      dirty = true;
      if (this.rise > 3.4) {
        this.rise = -1;
        H.set(this.hTarget);
      }
    } else {
      for (const i of [...this.data.buildings.map((b) => b.id), ...this.given.map(giftId)]) {
        const t = this.hTarget[i];
        if (Math.abs(H[i] - t) > 0.001 || Math.abs(this.hVel[i]) > 0.001) {
          this.hVel[i] += ((t - H[i]) * 130 - this.hVel[i] * 21) * dt;
          H[i] += this.hVel[i] * dt;
          if (Math.abs(H[i] - t) < 0.002 && Math.abs(this.hVel[i]) < 0.02) {
            H[i] = t;
            this.hVel[i] = 0;
          }
          dirty = true;
        }
      }
    }
    if (dirty) this.sendHeights();
  }

  private visible = (x: number, z: number): boolean => {
    const c = this.cam;
    const sx = (x - z - (c.x - c.z)) * C45 * c.zoom;
    const sy = (x + z - (c.x + c.z)) * KY * c.zoom + (c.oy ?? 0);
    return Math.abs(sx) < c.w / 2 + 30 && sy > -c.h / 2 - 30 && sy < c.h / 2 + 50;
  };

  /** People who play, listen and wait where the player gave something. */
  private visitors() {
    const t = this.time;
    for (const id of this.given) for (const c of GIFTS[id]?.crowd ?? []) {
      if (!this.visible(c.x, c.z)) continue;
      for (let i = 0; i < c.n; i++) {
        const w = this.walkers[(i * 7 + 40) % this.walkers.length];
        const k = i * 2.4 + 1;
        const at = (q: number): [number, number] => [c.x + Math.sin(q * 0.9 + k) * c.rx * (0.45 + 0.55 * Math.abs(Math.sin(k * 3))), c.z + Math.cos(q * 0.7 + k * 1.7) * c.rz * (0.4 + 0.6 * Math.abs(Math.cos(k * 2)))];
        const q = t * c.v;
        const [x, z] = at(q);
        const [X, Z] = at(q + 0.05);
        const fast = c.v > 0.1;
        this.walk.add(x, 0.44, z, fast ? Math.atan2(X - x, Z - z) : Math.atan2(GIFTS[id].x - x, GIFTS[id].z - z), w.scale, w.cols, t * (fast ? 5 + c.v * 5 : 0) + k, fast ? 1 : 0, 0);
      }
    }
  }
  private updateWalkers(dt: number) {
    const b = this.walk;
    b.clear();
    if (this.cam.zoom < 1.9) return;
    this.visitors();
    const r = this.rnd;
    const near: Loop[] = [];
    for (const l of this.data.loops) {
      if (!l.busy) continue;
      const cx = (l.x0 + l.x1) / 2;
      const cz = (l.z0 + l.z1) / 2;
      if (this.visible(cx, cz) || this.visible(l.x1, l.z1) || this.visible(l.x0, l.z1) || this.visible(l.x1, l.z0)) near.push(l);
    }
    if (!near.length) return;
    const weight = near.reduce((s, l) => s + l.busy, 0);
    const want = Math.min(this.walkers.length, Math.round(weight * 24));
    for (let i = 0; i < want; i++) {
      const w = this.walkers[i];
      let l = w.loop;
      if (!l || !near.includes(l)) {
        let k = r() * weight;
        l = near[0];
        for (const q of near) {
          k -= q.busy;
          if (k <= 0) {
            l = q;
            break;
          }
        }
        w.loop = l;
        w.s = r() * 2 * (l.x1 - l.x0 + l.z1 - l.z0);
      }
      const W = l.x1 - l.x0;
      const D = l.z1 - l.z0;
      const P = 2 * (W + D);
      w.s = (w.s + w.dir * w.v * dt + P) % P;
      w.ph += dt * w.v * 4.6;
      let x: number;
      let z: number;
      let yaw: number;
      const s = w.s;
      const o = w.o * 0.6;
      if (s < W) [x, z, yaw] = [l.x0 + s, l.z1 - o, Math.PI / 2];
      else if (s < W + D) [x, z, yaw] = [l.x1 - o, l.z1 - (s - W), Math.PI];
      else if (s < 2 * W + D) [x, z, yaw] = [l.x1 - (s - W - D), l.z0 + o, -Math.PI / 2];
      else [x, z, yaw] = [l.x0 + o, l.z0 + (s - 2 * W - D), 0];
      if (w.dir < 0) yaw += Math.PI;
      if (this.visible(x, z)) b.add(x, 0.35, z, yaw, w.scale, w.cols, w.ph, 1, 0);
    }
  }

  private scenery(night: number) {
    const P = this.r.particles;
    const t = this.time;
    for (const b of this.boats) b.clear();
    const boat = (k: number, x: number, z: number, yaw: number, col: number, s: number, wake: number) => {
      if (!this.visible(x, z) && !this.visible(x - 20, z - 20)) return;
      this.boats[k].add(x, -0.9 + Math.sin(t * 1.3 + x) * 0.12, z, yaw, s, [col, 0xffffff]);
      if (wake) for (let i = 1; i < 9; i++) P.add(x - Math.sin(yaw) * (7 * s + i * 3.4), -0.8, z - Math.cos(yaw) * (7 * s + i * 3.4), (2.4 + i * 0.9) * s, 0xe8f7fb, 0.34 * (1 - i / 9) * wake, 0, 0.5);
    };
    const path = (pts: number[][], u: number): [number, number, number] => {
      const n = pts.length;
      const q = (((u % 1) + 1) % 1) * n;
      const i = Math.floor(q);
      const f = q - i;
      const [a, b, c, d] = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
      const h = (k: number) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f);
      const g = (k: number) => 0.5 * (c[k] - a[k] + 2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f + 3 * (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f);
      return [h(0), h(1), Math.atan2(g(0), g(1))];
    };
    const ferry = [[312, 622], [240, 712], [110, 742], [-20, 770], [-110, 760], [-128, 700], [-60, 666], [80, 690], [220, 690]];
    boat(0, ...path(ferry, t * 0.0075), 0xe9782f, 1, 1);
    boat(0, ...path(ferry, t * 0.0075 + 0.5), 0xe9782f, 1, 1);
    const hud = [[-60, 560], [-92, 300], [-88, 40], [-96, -240], [-84, -520], [-70, -640], [-52, -480], [-56, -200], [-44, 20], [-50, 330]];
    boat(1, ...path(hud, t * 0.0021), 0xd8483f, 0.9, 0.35);
    boat(1, ...path(hud, t * 0.0021 + 0.33), 0x3f84c4, 0.9, 0.35);
    boat(2, ...path(hud, -t * 0.004 + 0.7), 0x8a3a32, 1, 0.9);
    const east = [[440, -460], [446, -300], [438, -100], [444, 80], [436, 250], [440, 420], [470, 560], [452, 380], [456, 160], [452, -60], [456, -320]];
    boat(0, ...path(east, t * 0.0042), 0x2f7fb8, 0.72, 0.9);
    boat(2, ...path(east, t * 0.0042 + 0.55), 0x2f6a4e, 0.9, 0.8);
    const bay = [[60, 860], [240, 900], [430, 860], [520, 760], [440, 620], [240, 780]];
    for (let i = 0; i < 4; i++) boat(1, ...path(bay, t * 0.0026 + i * 0.25), [0xf0b23c, 0x4fa56a, 0xffffff, 0xd8483f][i], 0.95, 0.3);

    // planes at the gates and on the runway
    for (const b of this.planes) b.clear();
    const g = this.look?.gates ?? [];
    for (let i = 0; i < 8; i++) {
      const c = g[i];
      if (!c) continue;
      this.planes[0].add(634 + i * 21.5, 0.1, 602.5, Math.PI, 0.6, [c.color, c.accent]);
    }
    const fly = (u: number, land: boolean, col: number, z: number, big: boolean) => {
      // u 0..1 along the strip and beyond
      const s = land ? 1 - u : u;
      let x: number;
      let y: number;
      if (s < 0.45) {
        const k = s / 0.45;
        x = 625 + k * k * 260;
        y = 0;
      } else {
        const k = (s - 0.45) / 0.55;
        x = 885 + k * 620;
        y = 230 * k ** 1.5;
      }
      const yaw = land ? -Math.PI / 2 : Math.PI / 2;
      this.planes[big ? 1 : 0].add(x, y + 0.1, z, yaw, big ? 0.55 : 0.6, [col, 0xffffff]);
      if (night > 0.3) P.add(x, y + 2, z, 6, 0xffffff, 0.5 * night, 3);
    };
    const T = 26;
    const cyc = (t / T) % 1;
    const n = Math.floor(t / T);
    const cols = [0x2f5fa8, 0xb8333a, 0x2b8a6a, 0xd99a33, 0x6a4f9c, 0x2f3a4c];
    const mine = g[0]?.color;
    if (cyc < 0.62) fly(cyc / 0.62, false, n % 2 && mine !== undefined ? mine : cols[n % 6], 706, n % 5 === 0);
    if (cyc > 0.3) fly((cyc - 0.3) / 0.7, true, cols[(n + 3) % 6], 768, n % 4 === 1);

    // steam from the street and smoke from stacks
    if (this.cam.zoom > 1.6) {
      for (let i = 0; i < 18; i++) {
        const x = [86, 154, 222, 290, 222, 154][i % 6] + (i % 2 ? 3 : -3);
        const z = -196 + Math.floor(i / 6) * 100 + (i % 3) * 50;
        if (!this.visible(x, z)) continue;
        for (let k = 0; k < 6; k++) {
          const a = (t * 0.3 + k / 6 + i * 0.37) % 1;
          P.add(x + a * 3.4 + Math.sin(t + i + k) * 0.5, 0.4 + a * 9, z - a * 1.4, 1.2 + a * 4.2, 0xf6f7f8, 0.32 * (1 - a) * Math.min(1, a * 6), 0);
        }
      }
    }
    // birds over the park and the harbour
    if (this.cam.zoom > 1.2 && night < 0.5) {
      for (let q = 0; q < 3; q++) {
        const cx = [148, 200, -40][q];
        const cz = [-330, 640, 640][q];
        for (let i = 0; i < 9; i++) {
          const a = t * (0.16 + q * 0.02) + q * 2 + i * 0.09;
          const x = cx + Math.cos(a) * (52 + i * 1.7);
          const z = cz + Math.sin(a * 1.2) * (46 + (i % 3) * 3);
          const f = Math.sin(t * 9 + i * 1.7);
          P.add(x - 0.5, 34 + (i % 4) + f * 0.35, z, 1.1, 0xffffff, 0.9, 2, 0.24);
          P.add(x + 0.5, 34 + (i % 4) + f * 0.35, z - 0.2, 1.1, 0xf4f6f8, 0.9, 2, 0.24);
        }
      }
    }
    // street lamps at night
    if (night > 0.25 && this.cam.zoom > 1.7) {
      for (const l of this.data.lamps) if (this.visible(l.x, l.z)) P.add(l.x, l.y + 0.1, l.z, 11, 0xffcf87, 0.26 * night, 3, 0.55);
    }
    // weather
    const w = this.sky ?? this.look?.weather;
    if (w === 'snow' || w === 'rain') {
      const c = this.cam;
      const N = w === 'snow' ? 170 : 150;
      for (let i = 0; i < N; i++) {
        const h1 = ((i * 0.61803) % 1) * (c.w + 80) - 40;
        const v = w === 'snow' ? 0.11 + (i % 5) * 0.02 : 1.25 + (i % 4) * 0.12;
        const h2 = (((i * 0.7548 + t * v) % 1) + 1) % 1;
        const [x, z] = unproject(c, h1 + (w === 'snow' ? Math.sin(t + i) * 14 : h2 * -30), h2 * (c.h + 60) - 30, 210);
        const s = (w === 'snow' ? 2.2 + (i % 3) : 1.6) / c.zoom;
        P.add(x, 210, z, s * (w === 'snow' ? 1.5 : 1), 0xf4f9ff, w === 'snow' ? 0.85 : 0.34, w === 'snow' ? 1 : 2, w === 'snow' ? 1 : 9);
      }
    }
  }

  /** A picture for the newspaper or a stamp: the city around a place, without pins. `close` brings the camera nearer. */
  photo(site: string | null, w: number, h: number, close = 1): HTMLCanvasElement | null {
    const R = this.r;
    if (!this.ready || R.lost || !R.canvas.width) return null;
    const c = this.cam;
    const was = { x: c.x, z: c.z, zoom: c.zoom, oy: c.oy, hold: this.hold };
    const s = site ? SITE[site] : null;
    const top = site ? this.topOf(site) : 40;
    const lift = Math.min(top, 60) * 0.5;
    c.zoom = (s ? (top > 40 ? 3.1 : 5) : 1.9) * close;
    c.x = (s?.x ?? 150) - (lift * COS30) / (KY * 2);
    c.z = (s?.z ?? 40) - (lift * COS30) / (KY * 2);
    c.oy = 0;
    this.hold = 0.36;
    this.bare = true;
    this.draw();
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const k = R.canvas.width / c.w;
    const cw = Math.min(c.w, (c.h * w) / h) * 0.94;
    const ch = (cw * h) / w;
    out.getContext('2d')?.drawImage(R.canvas, ((c.w - cw) / 2) * k, ((c.h - ch) / 2) * k, cw * k, ch * k, 0, 0, w, h);
    this.bare = false;
    this.hold = was.hold;
    Object.assign(c, { x: was.x, z: was.z, zoom: was.zoom, oy: was.oy });
    this.draw();
    return out;
  }
  private lying() {
    const wx = this.sky ?? this.look?.weather;
    const w = (this.look?.week ?? 24) % 52;
    return wx === 'snow' ? 0.9 : (w < 7 || w > 50) && wx !== 'rain' ? 0.24 : 0;
  }
  private bare = false;
  draw() {
    const R = this.r;
    const c = this.cam;
    if (R.lost) return;
    const look = this.look;
    const wk = look?.week ?? 24;
    const wx = this.sky ?? look?.weather ?? 'clear';
    const env = makeEnv({
      t: this.hold ?? this.dayT,
      week: wk,
      wet: wx === 'rain' ? 0.75 : 0,
      snow: this.white < 0 ? this.lying() : this.white,
      cloud: wx === 'clear' ? 0.13 : 0.24,
    });
    if (this.atlas.version !== this.atlasV) {
      R.setAtlas(this.atlas.canvas);
      this.atlasV = this.atlas.version;
    }
    // trees only change when the camera moves
    const sig = `${c.x.toFixed(1)},${c.z.toFixed(1)},${c.zoom.toFixed(3)},${c.w},${c.h},${(c.oy ?? 0).toFixed(0)}`;
    if (sig !== this.camSig) {
      this.camSig = sig;
      for (const b of this.treeB.flat()) b.clear();
      const trees = this.treeB[c.zoom < 1.7 ? 1 : 0];
      const cols = [0];
      for (const t of this.data.trees) {
        if (!this.visible(t.x, t.z) || this.cleared.some((q) => (q.x - t.x) ** 2 + (q.z - t.z) ** 2 < q.r * q.r)) continue;
        cols[0] = (Math.floor(t.a * 255) << 16) | (Math.floor(t.b * 255) << 8);
        trees[t.k].add(t.x, t.y, t.z, t.a * 6.28, t.s, cols);
      }
    }
    R.particles.n = 0;
    for (const b of this.cars.flat()) b.clear();
    const cars = this.cars[c.zoom < 2.4 ? 1 : 0];
    if (c.zoom > 1.05) {
      const col = [0, 0x33383d];
      for (const p of this.data.parked) {
        if (!this.visible(p.x, p.z)) continue;
        col[0] = [0xe8e9e7, 0x2d3136, 0x7d858b, 0xb8332f, 0x2f5f8f, 0xc7ccce, 0x3f5d4b, 0xd8c9a8, 0x6b2f33, 0x54606b, 0x8fb0bf, 0xe08f3c][p.c];
        cars[p.k].add(p.x, 0.06, p.z, p.yaw, 1, col);
      }
    }
    this.traffic.draw(cars, this.visible, c.zoom > 2 ? R.particles : null, env.night);
    this.scenery(env.night);
    this.drawPins();
    R.render(c, env, this.time);
  }

  private drawPins() {
    const S = this.r.sprites;
    const A = this.atlas;
    const c = this.cam;
    S.n = 0;
    if (this.bare) return;
    // neighbourhood names when far out
    const la = clamp((1.75 - c.zoom) * 3, 0, 1);
    if (la > 0.02 && !this.weekFx) {
      for (const [id, l] of this.labels) {
        const [x, y] = project(c, l.x, 40, l.z);
        if (x < -80 || x > c.w + 80 || y < -20 || y > c.h + 20) continue;
        S.add(x - l.w / 2, y - 12, l.w, l.h, A.uv.get(`l:${id}`)!, la * 0.95);
      }
    }
    const list: PinState[] = [];
    for (const p of this.pins.values()) {
      const [x, y] = project(c, p.x, p.y, p.z);
      p.sx = x;
      p.sy = y;
      if (x < -40 || x > c.w + 40 || y < -10 || y > c.h + 90) continue;
      list.push(p);
    }
    list.sort((a, b) => this.level(a) - this.level(b) || a.x + a.z - (b.x + b.z));
    const front = list.filter((p) => this.level(p) > 0 && p.shown > 0.5);
    for (const p of list) {
      if (!this.level(p)) {
        const k = this.pinScale(p);
        const under = front.some((f) => Math.abs(f.sx - p.sx) < 32 * k && Math.abs(f.sy - p.sy) < 40 * k);
        p.room += ((under ? 0.24 : 1) - p.room) * 0.16;
      } else p.room = 1;
      const k = this.pinScale(p) * Math.max(0, p.s) * (0.5 + p.shown * 0.5);
      if (k < 0.02 || p.shown < 0.02) continue;
      const uv = A.uv.get(p.brand ? `brand:${p.brand}` : p.icon);
      if (!uv) continue;
      const fade = p.shown * p.room * (p.dim ? 0.55 : 1) * (this.focus && this.focus !== p.site ? 0.5 : 1);
      const w = PIN_W * k;
      const h = PIN_H * k;
      let bob = this.focus === p.site ? Math.sin(this.time * 3) * 2.2 : 0;
      if (!this.focus && !this.weekFx && this.calls.has(p.site)) {
        const u = (this.time * 0.62 + (p.x * 0.37) % 0.4) % 1;
        const s = 20 + 74 * (1 - (1 - u) ** 2.4);
        S.add(p.sx - s / 2, p.sy - s / 4, s, s / 2, A.uv.get('ring')!, (1 - u) * 0.95 * fade, 0xf4c25b);
        if (!this.reduced && u < 0.42) bob = -Math.sin((u / 0.42) * Math.PI) * 11 * k;
      }
      S.add(p.sx - w / 2, p.sy - h + 3 * k + bob, w, h, uv, fade);
      if (p.badge) S.add(p.sx + 11 * k, p.sy - h + 0.5 * k + bob, 20 * k, 20 * k, A.uv.get(`b:${p.badge}`)!, fade);
    }
    for (const f of this.fx) {
      if (f.t < 0) continue;
      const u = f.t / f.life;
      const [x, y0] = project(c, f.x, f.y, f.z);
      const y = y0 - 34;
      if (f.kind === 'text') {
        const k = Math.min(1, f.t * 7);
        const s = 0.6 + 0.4 * outBack(k);
        let w = 0;
        for (const ch of f.text!) w += A.chars.get(ch)?.w ?? 0;
        let px = x - (w * s) / 2;
        const py = y - 26 - f.vy * (1 - (1 - u) ** 2);
        for (const ch of f.text!) {
          const q = A.chars.get(ch);
          if (!q) continue;
          S.add(px - 2.5 * s, py - 12 * s, (q.w + 5) * s, 24 * s, q.uv, 1 - Math.max(0, (u - 0.65) / 0.35), f.color);
          px += q.w * s;
        }
      } else if (f.kind === 'coin') {
        const px = x + f.vx * f.t;
        const py = y - f.vy * f.t + 210 * f.t * f.t;
        const s = 17 * Math.min(1, f.t * 9);
        S.add(px - (s / 2) * Math.abs(Math.cos(f.t * 9)), py - s / 2, s * Math.abs(Math.cos(f.t * 9)) + 1, s, A.uv.get('coin')!, 1 - Math.max(0, (u - 0.7) / 0.3));
      } else if (f.kind === 'balloons') {
        const s = outBack(Math.min(1, f.t * 2.4)) * this.pinScaleRaw();
        const lift = f.t > 4.6 ? (f.t - 4.6) ** 2 * 90 : 0;
        S.add(x - 26 * s + Math.sin(f.t * 1.4) * 2, y - 78 * s - lift, 44 * s, 62 * s, A.uv.get('balloons')!, 1 - Math.max(0, (f.t - 5.8) / 1.2), 0xffffff, Math.sin(f.t * 1.4) * 0.06);
      } else if (f.kind === 'confetti') {
        const d = Math.exp(-1.7 * f.t);
        const px = x + (f.vx * (1 - d)) / 1.7 + Math.sin(f.t * 6 + f.rot!) * 5;
        const py = y - (f.vy * (1 - d)) / 1.7 + 62 * f.t * f.t;
        const s = 7.5;
        S.add(px, py, s, s * (0.35 + 0.65 * Math.abs(Math.cos(f.t * 9 + f.rot!))), A.uv.get('dot')!, 1 - Math.max(0, (u - 0.7) / 0.3), f.color, f.rot! + f.t * 4);
      } else if (f.kind === 'ring') {
        const s = 30 + 150 * (1 - (1 - u) ** 3);
        S.add(x - s / 2, y - s / 2 + 8, s, s, A.uv.get('ring')!, (1 - u) * 0.8);
      }
    }
  }
  private pinScaleRaw() {
    return clamp(0.5 + (this.cam.zoom - 0.8) * 0.26, 0.56, 1);
  }
}
export { inkOn, LOGO_GLYPHS };
