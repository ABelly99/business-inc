/** Photo studio: takes the pictures of cars, planes, gifts and the app icon from the game's own models. Used by tools/render-art.mjs. */
import '../src/ui/fonts.css';
import { lookOf } from '../src/app/city';
import { GIFTS } from '../src/city/gifts';
import { CityView } from '../src/city/view';
import type { Glyph } from '../src/data/glyphs';
import { mat, PAT, shade, type V3 } from '../src/gfx/mesh';
import { project } from '../src/gfx/renderer';
import { cafe } from '../src/scenes/cafe';
import { Room } from '../src/scenes/kit';
import { stage } from '../src/scenes/stage';
import { HANGS, treasure } from '../src/scenes/things';
import { newGame } from '../src/sim/game';
import { STYLES } from '../src/sim/data/offers';

const S = stage()!;
S.still = true;
const png = (c: HTMLCanvasElement, q = 0.86) => c.toDataURL('image/webp', q);

/** Draw a room of a given size in pixels, with a soft shadow on the ground below. */
function take(room: Room, W: number, H: number, o: { glyph?: Glyph; pad?: number; ground?: [number, number, number, number]; back?: (g: CanvasRenderingContext2D, w: number, h: number) => void; crop?: number } = {}) {
  // twice the size and then down again, for clean edges
  const [w, h] = [W * 2, H * 2];
  const pad = (o.pad ?? 6) * 2;
  S.show(room, o.glyph ?? 'coffee');
  S.pad = { t: pad, b: pad, x: pad };
  S.canvas.width = w;
  S.canvas.height = h;
  S.cam.w = w;
  S.cam.h = h;
  S.fit();
  if (o.crop) {
    S.cam.zoom *= o.crop;
    S.cam.ox! *= o.crop;
    S.cam.oy! *= o.crop;
  }
  S.draw(0);
  S.draw(0.001);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.scale(0.5, 0.5);
  o.back?.(g, w, h);
  if (o.ground) {
    const [x, z, rx, rz] = o.ground;
    const at = (a: number, b: number) => project(S.cam, a, 0, b);
    g.save();
    g.filter = `blur(${(S.cam.zoom * 0.045).toFixed(1)}px)`;
    g.fillStyle = 'rgba(0,0,0,.42)';
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * Math.PI * 2;
      const e = 0.62;
      const k = (v: number) => Math.sign(v) * Math.abs(v) ** e;
      const [a, b] = at(x + k(Math.cos(t)) * rx, z + k(Math.sin(t)) * rz);
      if (i) g.lineTo(a, b);
      else g.moveTo(a, b);
    }
    g.fill();
    g.restore();
  }
  g.drawImage(S.canvas, 0, 0);
  return c;
}
const corners = ([x0, y0, z0, x1, y1, z1]: number[]): V3[] => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z] as V3)));

const FIGURE: Record<string, number[]> = { statue: [-0.55, 0, -0.5, 0.55, 2.45, 0.6], jet: [-0.75, 0, -0.75, 0.75, 1.5, 0.75], plant: [-0.75, 0, -0.75, 0.75, 2.2, 0.75], piano: [-0.8, 0, -1, 0.8, 1.9, 1.2] };
const TURN: Record<string, number> = { bike: -0.3, piano: -0.7, roadster: 0.42, yacht: 0.5, scope: 0.4, dino: 0.6, statue: 0.2, aquarium: 0.1, jet: 0.5, dog: 0.5, capsule: 0.4 };
const api = {
  item(id: string) {
    const s = new Room(3);
    s.size(4, 4, 3);
    treasure(s, id, 0, 0, TURN[id] ?? 0.15, 9, HANGS.has(id) ? 0.2 : 0);
    const b = FIGURE[id] ?? s.b.bounds();
    s.frame = corners(b);
    s.lit = { x0: b[0] - 1, z0: b[2] - 1, x1: b[3] + 1, z1: b[5] + 1, h: b[4] + 1 };
    const flat = HANGS.has(id);
    return png(take(s, 480, 480, { pad: 26, glyph: 'star', ground: flat ? undefined : [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / (id === 'plant' ? 3.4 : 2), (b[5] - b[2]) / (id === 'plant' ? 3.4 : 2)] }));
  },
  car(id: string) {
    const body: Record<string, string> = { used: 'cab', hybrid: 'cab', ev: 'ev', van: 'van', exec: 'limo', robo: 'ev' };
    const col: Record<string, number[]> = { used: [0xd8a72a, 0xf6f3ea], hybrid: [0xf4c22b, 0xf6f3ea], ev: [0xf4c22b, 0xf6f3ea], van: [0xf4c22b, 0xf6f3ea], exec: [0x23262c, 0xc79a45], robo: [0xf2f4f4, 0x39c0b4] };
    const s = new Room(3);
    s.size(5, 5, 2);
    s.prop(body[id], 0, 0, Math.PI / 2, col[id]);
    const l = id === 'van' ? 2.75 : id === 'exec' ? 2.95 : 2.4;
    const hh = id === 'van' ? 2.1 : 1.62;
    if (id === 'robo') {
      s.b.cyl(0.1, 0, 0.3, 1.52, 1.8, 14, mat(0x23262c), mat(0x39c0b4, { em: 0.7 }));
      s.b.cyl(0.1, 0, 0.31, 1.6, 1.68, 14, mat(0x39c0b4, { em: 0.9 }), null);
    }
    s.frame = corners([-l, 0, -1.05, l, hh, 1.05]);
    s.lit = { x0: -l - 1, z0: -2, x1: l + 1, z1: 2, h: 3 };
    return png(take(s, 570, 336, { pad: 14, ground: [0, 0, l * 0.96, 1] }));
  },
  plane(id: string) {
    const model: Record<string, string> = { prop: 'plane-prop', jet: 'plane-narrow', long: 'plane-narrow', wide: 'plane-wide' };
    const col: Record<string, number[]> = { prop: [0x2f8f8a, 0xffffff], jet: [0x2f5fa8, 0xffffff], long: [0xb8453a, 0xffffff], wide: [0x27406b, 0xe0ad3f] };
    const s = new Room(3);
    const span: Record<string, [number, number, number]> = { prop: [13.5, 13.5, 7], jet: [18, 18.5, 11.5], long: [18, 18.5, 11.5], wide: [25, 26, 14] };
    const [w, l, h] = span[id];
    s.size(w, l, h);
    s.prop(model[id], 0, 0, Math.PI * 0.75, col[id]);
    const e = 0.72;
    s.frame = [[-w * e, h * 0.3, -w * e], [w * e, h * 0.3, w * e], [l * e, 0, -l * e], [-l * e, h, l * e], [0, h, 0], [w * 0.4, 0, w * 0.4]];
    s.lit = { x0: -l * 1.1, z0: -l * 1.1, x1: l * 1.1, z1: l * 1.1, h };
    return png(take(s, 660, 420, { pad: 8 }));
  },
  style(id: string) {
    const lvl = 3;
    const r = cafe({ size: 900, style: id, level: lvl, equip: 1, menu: ['cake'], late: false, staff: 4, util: 0.5, brand: STYLES.length ? 0xb5432f : 0, ink: 0xffffff, seed: 9 });
    return png(take(r, 420, 270, { pad: 0, crop: 1.5, back: (g, w, h) => { g.fillStyle = '#2b1d17'; g.fillRect(0, 0, w, h); } }), 0.84);
  },
  icon(size: number, edge = 0.085) {
    // three blocks that grow like a chart: a café, a hotel, a tower, with a taxi below and a plane above
    const s = new Room(5);
    const { b } = s;
    s.size(12, 12, 12);
    const win = (c: number, g: number, cw = 1.02, ch = 1.24) => mat(c, { pat: PAT.WIN, c2: g, cw, ch, fx: 0.58, fy: 0.6, lit: 1 });
    const tower = (x: number, z: number, w: number, h: number, c: number, g: number) => {
      b.box(x - w, 0, z - w, x + w, h, z + w, win(c, g), { top: mat(shade(c, 1.12)) });
      b.box(x - w - 0.14, h, z - w - 0.14, x + w + 0.14, h + 0.42, z + w + 0.14, mat(shade(c, 1.18)));
    };
    b.box(-6.2, -0.9, -6.2, 6.2, 0.3, 6.2, mat(0xe2d6be), { top: mat(0xf4ecda) });
    // café in front
    b.push().translate(-3, 0.3, 3).scale(1.12);
    b.box(-2.2, 0, -2.2, 2.2, 2.9, 2.2, mat(0xf1e4cb), { top: mat(0x8fbf62) });
    b.box(-1.7, 0.3, 2.2, 1.7, 1.9, 2.24, mat(0xffe0a0, { em: 0.35 })).box(2.2, 0.3, -1.7, 2.24, 1.9, 1.7, mat(0xffe0a0, { em: 0.35 }));
    const aw = mat(0xdc4a3b, { pat: PAT.STRIPES, c2: 0xfdf6e6, cw: 0.92 });
    b.quad([-2.3, 1.6, 3.4], [2.3, 1.6, 3.4], [2.3, 2.7, 2.2], [-2.3, 2.7, 2.2], aw).quad([3.4, 1.6, 2.3], [3.4, 1.6, -2.3], [2.2, 2.7, -2.3], [2.2, 2.7, 2.3], aw).tri([2.3, 1.6, 3.4], [3.4, 1.6, 2.3], [2.2, 2.7, 2.2], mat(0xdc4a3b));
    b.pop();
    tower(-3.1, -3.1, 2.2, 6.6, 0x34a096, 0x174f4c);
    tower(3, -3, 2.5, 12.2, 0xf3b93f, 0x9a6418);
    b.box(1.7, 12.5, -4.3, 4.3, 13.5, -1.7, mat(0xf6c85f), { top: mat(0xffdf8c) });
    b.cyl(3, -3, 0.2, 13.5, 16, 7, mat(0xf8f1df), null, 0.06);
    s.prop('cab', 3.9, 3.4, Math.PI, [0xf6c62d, 0xffffff], { scale: 1.42, y: 0.3 });
    s.prop('plane-narrow', -9.9, -1, Math.PI * 0.62, [0xdc4a3b, 0xffffff], { scale: 0.29, y: 7.9 });
    s.frame = [[-6.2, 0, 6.2], [6.2, 0, -6.2], [6.2, -0.9, 6.2], [3, 15.6, -3]];
    s.lit = { x0: -12, z0: -7, x1: 7, z1: 7, h: 15 };
    const c = take(s, size, size, {
      pad: size * edge,
      ground: [0.5, 0.5, 6.6, 6.6],
      back: (g, w, h) => {
        const q = g.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, w * 0.8);
        q.addColorStop(0, '#2f6f67');
        q.addColorStop(1, '#143733');
        g.fillStyle = q;
        g.fillRect(0, 0, w, h);
      },
    });
    return c.toDataURL('image/png');
  },
};
Object.assign(window, { studio: api, S });

// the city: gifts and the share picture
const canvas = document.createElement('canvas');
document.body.append(canvas);
const city = new CityView(canvas, "'BI Grotesk', system-ui, sans-serif");
Object.assign(window, {
  gift: async (id: string) => {
    const at = GIFTS[id];
    const zoom: Record<string, number> = { court: 10.5, garden: 12.5, music: 9.5, library: 8, ferry: 9, hospital: 7.4, stadium: 7.6 };
    const up = at.top * 1.2;
    city.resize(730, 380, 1);
    Object.assign(city.cam, { x: at.x - (id === 'stadium' ? 14 : 0) - up * 0.5, z: at.z + (id === 'stadium' ? 6 : 0) - up * 0.5, zoom: zoom[id], oy: 0 });
    city.hold = 0.4;
    city.update(0.016);
    city.draw();
    const c = document.createElement('canvas');
    c.width = 730;
    c.height = 380;
    c.getContext('2d')!.drawImage(city.canvas, 0, 0);
    return png(c, 0.82);
  },
  share: async () => {
    city.resize(1200, 630, 1);
    Object.assign(city.cam, { x: 215, z: 455, zoom: 2.45, oy: 0 });
    city.hold = 0.735;
    city.update(0.016);
    city.draw();
    const el = document.getElementById('share')!;
    el.style.display = 'block';
    el.append(canvas);
    el.insertAdjacentHTML('beforeend', `<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgb(14 13 18/.86),rgb(14 13 18/.5) 42%,transparent 66%)"></div><div style="position:absolute;left:72px;top:176px;font:800 128px/0.92 'BI Grotesk';letter-spacing:-.035em;color:#fbf5e8">Business<br>Inc.</div><div style="position:absolute;left:78px;top:438px;font:600 31px/1.35 'BI Grotesk';color:#f4c25b;width:600px">Start with one café.<br>End with your name on the skyline.</div>`);
  },
});
await document.fonts.load("700 16px 'BI Grotesk'");
await document.fonts.load("800 16px 'BI Grotesk'");
for (const _ of [0]) await city.load(() => {});
const g = newGame({ name: 'Your name', face: 3, start: 'heir', seed: 5 });
g.projects = Object.keys(GIFTS);
g.week = 24;
g.weather = 'clear';
city.setWorld({ ...lookOf(g), pins: [] });
for (let i = 0; i < 40; i++) city.update(0.05);
document.title = 'ready';
