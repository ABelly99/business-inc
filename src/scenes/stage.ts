/** The one stage for all rooms: a second small 3D view that moves from screen to screen. */
import type { Glyph } from '../data/glyphs';
import { glyphPath } from '../city/atlas';
import { indoorEnv } from '../gfx/env';
import type { MeshBuilder } from '../gfx/mesh';
import { type CarKind, carMesh, personMesh, planeMesh } from '../gfx/models/actors';
import { type Batch, type Cam, KIND, project, Renderer, type StaticMesh } from '../gfx/renderer';
import type { Figure, Prop, Room, Stop } from './kit';

const MODELS: Record<string, () => MeshBuilder> = {
  'plane-narrow': () => planeMesh('narrow'),
  'plane-wide': () => planeMesh('wide'),
  'plane-prop': () => planeMesh('prop'),
};
const build = (m: string) => (MODELS[m] ? MODELS[m]() : carMesh(m as CarKind));

interface Live {
  yaw: number;
  ph: number;
  round: number;
}
export class Stage {
  canvas = document.createElement('canvas');
  R: Renderer;
  room: Room | null = null;
  cam: Cam = { x: 0, z: 0, zoom: 20, w: 390, h: 290, ox: 0, oy: 0 };
  /** a guest was served: position on the canvas in css pixels */
  onServe: ((x: number, y: number) => void) | null = null;
  still = false;
  /** where the model sits inside the view: free space left at the edges */
  pad = { t: 14, b: 12, x: 10 };
  private crowd: Batch;
  private kinds = new Map<string, Batch>();
  private solid: StaticMesh[] = [];
  private live: Live[] = [];
  private time = 0;
  private raf = 0;
  private was = 0;
  private glyph = '';
  private env = indoorEnv(0);
  private due = 0;

  constructor() {
    this.R = new Renderer(this.canvas, { indoor: true, alpha: true, shadow: 1024 });
    this.crowd = this.R.addBatch(this.R.model(personMesh()), KIND.PERSON, 72, true);
    this.R.onRestore = () => {
      this.kinds.clear();
      this.R.batches = [];
      this.R.meshes = [];
      this.solid = [];
      this.crowd = this.R.addBatch(this.R.model(personMesh()), KIND.PERSON, 72, true);
      const g = this.glyph;
      this.glyph = '';
      this.R.atlas = null;
      if (g) this.logo(g as Glyph);
      if (this.room) this.show(this.room, g as Glyph);
    };
  }
  private logo(g: Glyph) {
    if (this.glyph === g) return;
    this.glyph = g;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff';
    x.fill(glyphPath(g));
    this.R.setAtlas(c);
    this.R.rects.set([0, 0, 1, 1], 0);
  }
  show(room: Room, glyph: Glyph) {
    const R = this.R;
    this.room = room;
    this.logo(glyph);
    for (const m of this.solid) R.removeMesh(m);
    this.solid = [];
    if (room.n.ni) this.solid.push(R.addMesh(room.n, { shadow: false }));
    if (room.b.ni) this.solid.push(R.addMesh(room.b, { shadow: true }));
    if (room.g.ni) this.solid.push(R.addMesh(room.g, { shadow: false, alpha: 0.26 }));
    for (const p of room.props) {
      if (!this.kinds.has(p.model)) this.kinds.set(p.model, R.addBatch(R.model(build(p.model)), KIND.RIGID, 24, true));
    }
    this.live = room.people.map((f) => ({ yaw: f.yaw, ph: f.ph, round: -1 }));
    R.bounds = room.lit ?? { x0: -0.4, z0: -0.4, x1: room.W + 0.2, z1: room.D + 0.2, h: room.H + 0.3 };
    R.range = Math.max(60, room.W + room.D + room.H * 2);
    this.env = indoorEnv(room.night);
    this.due = room.rate;
    this.fit();
    this.draw(0);
  }
  resize(w: number, h: number) {
    if (w < 2 || h < 2) return;
    const d = Math.min(2.5, devicePixelRatio || 1);
    const W = Math.round(w * d);
    const H = Math.round(h * d);
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.cam.w = w;
    this.cam.h = h;
    this.fit();
    if (this.room) this.draw(0);
  }
  /** Fill the view with the room, whatever its size. */
  fit() {
    const r = this.room;
    if (!r) return;
    const c = this.cam;
    c.x = c.z = 0;
    c.zoom = 1;
    c.ox = c.oy = 0;
    let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
    for (const [x, y, z] of r.frame ?? [[0, r.H, 0], [r.W, r.H, 0], [0, r.H, r.D], [r.W, -r.low, r.D], [r.W, 0, 0], [0, 0, r.D]]) {
      const [a, b] = project(c, x, y, z);
      x0 = Math.min(x0, a);
      x1 = Math.max(x1, a);
      y0 = Math.min(y0, b);
      y1 = Math.max(y1, b);
    }
    const { pad } = this;
    c.zoom = Math.min((c.w - pad.x * 2) / (x1 - x0), (c.h - pad.t - pad.b) / (y1 - y0));
    c.ox = -((x0 + x1) / 2 - c.w / 2) * c.zoom;
    c.oy = -((y0 + y1) / 2 - c.h / 2) * c.zoom + (pad.t - pad.b) / 2;
  }
  start() {
    if (this.raf) return;
    this.was = performance.now();
    const step = (t: number) => {
      this.raf = requestAnimationFrame(step);
      const d = Math.min(0.05, (t - this.was) / 1000);
      this.was = t;
      this.draw(this.still ? 0 : d);
    };
    this.raf = requestAnimationFrame(step);
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  draw(d: number) {
    const r = this.room;
    if (!r || this.R.lost || this.cam.w < 2) return;
    this.time += d;
    const t = this.time;
    this.crowd.clear();
    for (const [i, f] of r.people.entries()) this.person(f, this.live[i], t, d);
    for (const b of this.kinds.values()) b.clear();
    for (const p of r.props) this.thing(p, t);
    r.tick?.(this.R, t, d);
    this.R.render(this.cam, this.env, t);
    if (r.till && r.rate > 0 && d > 0) {
      this.due -= d;
      if (this.due <= 0) {
        this.due = r.rate;
        const [x, y] = project(this.cam, ...r.till);
        this.onServe?.(x, y);
      }
    }
  }
  private person(f: Figure, l: Live, t: number, d: number) {
    let { x, y, z, yaw, pose, item } = f;
    if (f.fixed) {
      this.crowd.add(x, y, z, yaw, f.scale, f.cols, f.ph, 1, 0, f.hair, f.outfit, 0);
      return;
    }
    let amp = pose === 0 ? 0.03 : 1;
    let walking = false;
    if (f.loop) {
      const p = along(f.loop, t + (f.at ?? 0));
      ({ x, z } = p);
      y = p.y;
      walking = p.moving;
      pose = walking ? 0 : (p.stop.pose ?? 0);
      item = p.item ?? f.item;
      yaw = walking ? p.yaw : (p.stop.yaw ?? l.yaw);
      let k = (yaw - l.yaw) % (Math.PI * 2);
      if (k > Math.PI) k -= Math.PI * 2;
      if (k < -Math.PI) k += Math.PI * 2;
      l.yaw += k * Math.min(1, d * 9 + (d === 0 ? 1 : 0));
      yaw = l.yaw;
      if (x < -0.62 && !p.moving) return;
      amp = walking ? 0.85 : pose === 0 ? 0.03 : 1;
      l.ph += d * (walking ? p.speed * 4.1 : 1.1);
    } else l.ph += d * (pose === 0 ? 1.1 : pose === 4 ? 7 : 2.2);
    if (pose === 1 || pose === 3) amp = 0;
    if (pose === 2 || pose >= 6) amp = 0.02;
    this.crowd.add(x, y, z, yaw, f.scale, f.cols, l.ph, amp, pose, f.hair, f.outfit, item);
  }
  private thing(p: Prop, t: number) {
    const b = this.kinds.get(p.model)!;
    let { x, y, z, yaw } = p;
    if (p.loop) {
      const q = along(p.loop, t + (p.at ?? 0));
      if (x0out(q)) return;
      ({ x, y, z } = q);
      yaw = q.stop.yaw ?? q.yaw;
    }
    b.add(x, y, z, yaw, p.scale, p.cols);
  }
}
/** parked outside the door: not in the picture */
const x0out = (q: { x: number; moving: boolean }) => q.x < -1.2 && !q.moving;
const totals = new WeakMap<Stop[], number>();
/** Where somebody is on their round at a given second. */
export function along(loop: Stop[], time: number) {
  let all = totals.get(loop);
  if (all === undefined) {
    all = loop.reduce((s, l) => s + l.go + (l.stay ?? 0), 0);
    totals.set(loop, all);
  }
  let t = ((time % all) + all) % all;
  const n = loop.length;
  let last = loop[n - 1];
  for (let i = 0; i < n; i++) {
    const s = loop[i];
    if (t < s.go) {
      const k = t / s.go;
      const dx = s.x - last.x;
      const dz = s.z - last.z;
      const len = Math.hypot(dx, dz);
      return { x: last.x + dx * k, z: last.z + dz * k, y: (last.y ?? 0) + ((s.y ?? 0) - (last.y ?? 0)) * k, moving: len > 0.02, yaw: len > 0.02 ? Math.atan2(dx, dz) : (s.yaw ?? 0), speed: len / s.go, stop: s, item: s.item };
    }
    t -= s.go;
    if (t < (s.stay ?? 0)) return { x: s.x, z: s.z, y: s.y ?? 0, moving: false, yaw: s.yaw ?? 0, speed: 0, stop: s, item: s.item };
    t -= s.stay ?? 0;
    last = s;
  }
  const s = loop[n - 1];
  return { x: s.x, z: s.z, y: s.y ?? 0, moving: false, yaw: s.yaw ?? 0, speed: 0, stop: s, item: s.item };
}
let one: Stage | null = null;
export function stage(): Stage | null {
  if (one) return one;
  try {
    one = new Stage();
  } catch {
    return null;
  }
  return one;
}
