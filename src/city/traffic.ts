/** Cars that follow lanes, keep their distance, stop at lights and turn at corners. */
import { CARS } from '../gfx/models/actors';
import { type Rng, rngFrom } from '../gfx/models/buildings';
import type { Batch, Particles } from '../gfx/renderer';
import type { Lane, Node } from './build';

const KINDS = ['sedan', 'cab', 'suv', 'van', 'bus', 'truck', 'limo', 'ev'] as const;
export type CarType = (typeof KINDS)[number];
export const CAR_KINDS = KINDS;
const LEN = [4.6, 4.6, 4.7, 5.5, 11.4, 7.4, 5.2, 4.6];

interface Turn {
  t: number;
  len: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  cx: number;
  cz: number;
  y: number;
  to: number;
  ts: number;
}
interface Car {
  lane: number;
  s: number;
  v: number;
  k: number;
  c: number;
  brand: number;
  link: number;
  decided: number;
  wait: number;
  turn: Turn | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const CYCLE = 13;
export class Traffic {
  cars: Car[] = [];
  private byLane: Car[][];
  private r: Rng = rngFrom(99);
  time = 0;
  /** share of taxis painted in the player's colours */
  brandShare = 0;
  brandColor = 0xf7c02b;
  brandAccent = 0x222222;

  constructor(
    private lanes: Lane[],
    private nodes: Node[],
    count: number,
  ) {
    this.byLane = lanes.map(() => []);
    const w = (l: Lane) => l.len * (l.taxi > 0.2 ? 1.3 : l.taxi > 0.05 ? 0.62 : 0.3);
    const total = lanes.reduce((s, l) => s + w(l), 0);
    for (let i = 0; i < lanes.length; i++) {
      const n = Math.round((w(lanes[i]) / total) * count * (0.75 + this.r() * 0.5));
      for (let k = 0; k < n; k++) this.spawn(i, ((k + this.r() * 0.7) / n) * (lanes[i].len - 8) + 2);
    }
    this.sort();
  }
  private spawn(lane: number, s: number) {
    const r = this.r;
    const L = this.lanes[lane];
    const taxi = r() < L.taxi;
    const q = r();
    const k = taxi ? 1 : q < 0.05 && L.axis === 1 ? 4 : q < 0.11 ? 5 : q < 0.2 ? 3 : q < 0.44 ? 2 : q < 0.6 ? 7 : q < 0.63 ? 6 : 0;
    const c: Car = { lane, s, v: L.speed * 0.7, k, c: Math.floor(r() * CARS.length), brand: r(), link: -1, decided: -1, wait: 0, turn: null, x: 0, y: 0, z: 0, yaw: 0 };
    this.cars.push(c);
    this.byLane[lane].push(c);
  }
  private sort() {
    for (const l of this.byLane) l.sort((a, b) => b.s - a.s);
  }
  green(node: number, axis: 0 | 1): boolean {
    const p = (this.time / CYCLE + this.nodes[node].phase) % 1;
    return axis === 1 ? p < 0.5 : p > 0.56 && p < 0.94;
  }

  step(dt: number, mul = 1) {
    this.time += dt * mul;
    const h = Math.min(0.05, dt) * mul;
    const n = Math.max(1, Math.ceil(h / 0.05));
    for (let i = 0; i < n; i++) this.sub(h / n);
  }
  private sub(dt: number) {
    const { lanes, byLane, r } = this;
    for (let li = 0; li < lanes.length; li++) {
      const L = lanes[li];
      const list = byLane[li];
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const len = LEN[c.k];
        let gap = 1e6;
        const lead = i > 0 ? list[i - 1] : null;
        if (lead) gap = lead.s - LEN[lead.k] / 2 - c.s - len / 2 - 1.6;
        // signals
        for (const st of L.stops) {
          const d = st.s - c.s - len / 2;
          if (d < -1.5) continue;
          if (d > 34) break;
          if (c.decided !== st.node) {
            c.decided = st.node;
            c.link = -1;
            const opts: number[] = [];
            for (let q = 0; q < L.links.length; q++) if (L.links[q].node === st.node) opts.push(q);
            const ends = L.len - st.s < 16;
            if (opts.length && (ends || r() < 0.24) && c.k !== 4) c.link = opts[Math.floor(r() * opts.length)];
            else if (opts.length && ends) c.link = opts[0];
          }
          const red = !this.green(st.node, L.axis);
          const blocked = lead && lead.s - LEN[lead.k] / 2 < st.s + 20 && lead.s > st.s && lead.v < 1.5;
          if ((red || blocked) && d > -0.6) gap = Math.min(gap, d - 0.3);
          break;
        }
        const target = gap <= 0 ? 0 : Math.min(L.speed * (0.86 + c.brand * 0.28), Math.sqrt(2 * 9 * gap));
        c.v += Math.max(-16 * dt, Math.min(5.5 * dt, target - c.v));
        if (c.v < 0) c.v = 0;
        c.s += Math.min(c.v * dt, Math.max(0, gap));
        if (c.link >= 0) {
          const k = L.links[c.link];
          if (c.s >= k.s) {
            const T = lanes[k.to];
            const tl = byLane[k.to];
            const free = !tl.some((o) => Math.abs(o.s - k.ts) < (LEN[o.k] + len) / 2 + 2.5);
            if (free) {
              const a = this.at(L, c.s);
              const b = this.at(T, k.ts);
              const horiz = L.axis === 0;
              const cx = horiz ? b[0] : a[0];
              const cz = horiz ? a[2] : b[2];
              const d = Math.hypot(cx - a[0], cz - a[2]) + Math.hypot(b[0] - cx, b[2] - cz);
              c.turn = { t: 0, len: d * 0.86, ax: a[0], az: a[2], bx: b[0], bz: b[2], cx, cz, y: a[1], to: k.to, ts: k.ts };
              list.splice(i, 1);
              i--;
              continue;
            }
            c.s = k.s;
            c.v = 0;
            c.wait += dt;
            if (c.wait > 5) {
              c.wait = 0;
              if (L.len - k.s > 20) c.link = -1;
            }
          }
        }
        if (c.s > L.len) {
          // end of the road: come back somewhere else
          list.splice(i, 1);
          i--;
          for (let q = 0; q < 12; q++) {
            const t = Math.floor(r() * lanes.length);
            if (!byLane[t].length || byLane[t][byLane[t].length - 1].s > 14) {
              c.lane = t;
              c.s = 1;
              c.link = -1;
              c.decided = -1;
              byLane[t].push(c);
              break;
            }
            if (q === 11) {
              c.lane = t;
              c.s = 0;
              byLane[t].push(c);
            }
          }
        }
      }
    }
    for (const c of this.cars) {
      if (!c.turn) continue;
      const u = c.turn;
      c.v += Math.max(-8 * dt, Math.min(5 * dt, 7.5 - c.v));
      u.t += (c.v * dt) / u.len;
      if (u.t >= 1) {
        c.lane = u.to;
        c.s = u.ts;
        c.link = -1;
        c.decided = -1;
        c.turn = null;
        const l = byLane[u.to];
        let i = 0;
        while (i < l.length && l[i].s > c.s) i++;
        l.splice(i, 0, c);
      }
    }
  }
  private at(L: Lane, s: number): [number, number, number, number] {
    let i = 0;
    while (i < L.s.length - 2 && L.s[i + 1] < s) i++;
    const f = (s - L.s[i]) / (L.s[i + 1] - L.s[i]);
    const p = L.p;
    const o = i * 3;
    return [p[o] + (p[o + 3] - p[o]) * f, p[o + 1] + (p[o + 4] - p[o + 1]) * f, p[o + 2] + (p[o + 5] - p[o + 2]) * f, Math.atan2(p[o + 3] - p[o], p[o + 5] - p[o + 2])];
  }

  /** Push visible cars into the instance batches. */
  draw(batches: Batch[], vis: (x: number, z: number) => boolean, glow: Particles | null, night: number) {
    const col = [0, 0];
    for (const c of this.cars) {
      let x: number;
      let y: number;
      let z: number;
      let yaw: number;
      if (c.turn) {
        const u = c.turn;
        const t = u.t;
        const m = 1 - t;
        x = m * m * u.ax + 2 * m * t * u.cx + t * t * u.bx;
        z = m * m * u.az + 2 * m * t * u.cz + t * t * u.bz;
        yaw = Math.atan2(2 * m * (u.cx - u.ax) + 2 * t * (u.bx - u.cx), 2 * m * (u.cz - u.az) + 2 * t * (u.bz - u.cz));
        y = u.y;
      } else {
        const p = this.at(this.lanes[c.lane], c.s);
        [x, y, z, yaw] = p;
      }
      c.x = x;
      c.z = z;
      if (!vis(x, z)) continue;
      const mine = c.k === 1 && c.brand < this.brandShare;
      col[0] = c.k === 1 ? (mine ? this.brandColor : 0xf7c02b) : c.k === 4 ? (c.c % 3 ? 0x2f6ca8 : 0xe9ebe8) : CARS[c.c];
      col[1] = c.k === 1 ? (mine ? this.brandAccent : 0x26282b) : c.k === 4 ? 0xe9ebe8 : c.k === 5 ? CARS[(c.c * 5 + 3) % CARS.length] : c.k === 3 ? 0xf2f2ef : 0x3c4146;
      batches[c.k].add(x, y, z, yaw, 1, col);
      if (glow && night > 0.3) {
        const s = Math.sin(yaw);
        const k = Math.cos(yaw);
        glow.add(x + s * 5.6, y + 0.12, z + k * 5.6, 7.5, 0xffe2a4, 0.3 * night, 3, 0.5);
        glow.add(x - s * 3, y + 0.4, z - k * 3, 2.6, 0xff3a2a, 0.34 * night, 3, 0.6);
      }
    }
  }
}
