/** One texture with every pin, logo, badge and digit drawn over the city. Painted with canvas 2D at runtime. */
import { GLYPHS, type Glyph } from '../data/glyphs';

export type UV = [number, number, number, number];
const S = 3;
const W = 2048;
const H = 1536;
export const PIN_W = 50;
export const PIN_H = 80;
/** logos of companies; two more slots hold the name on the arena and a heart */
export const LOGO_SLOTS = 24;
export const RECTS = LOGO_SLOTS + 2;

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const paths = new Map<string, Path2D>();
export function glyphPath(g: Glyph): Path2D {
  let p = paths.get(g);
  if (!p) {
    p = new Path2D(GLYPHS[g]);
    paths.set(g, p);
  }
  return p;
}
export function drawGlyph(g: CanvasRenderingContext2D, name: Glyph, cx: number, cy: number, size: number, color: string) {
  g.save();
  g.translate(cx - size / 2, cy - size / 2);
  g.scale(size / 256, size / 256);
  g.fillStyle = color;
  g.fill(glyphPath(name));
  g.restore();
}
const luma = (c: number) => (((c >> 16) & 255) * 0.299 + ((c >> 8) & 255) * 0.587 + (c & 255) * 0.114) / 255;
export const inkOn = (c: number) => (luma(c) > 0.66 ? '#23252a' : '#ffffff');

export class Atlas {
  canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  uv = new Map<string, UV>();
  chars = new Map<string, { uv: UV; w: number }>();
  rects = new Float32Array(RECTS * 4);
  version = 0;
  private cx = 2;
  private cy = 2;
  private rowH = 0;
  private boxes = new Map<string, [number, number, number, number]>();

  constructor(private font: string) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.g = this.canvas.getContext('2d')!;
    this.base();
  }

  private slot(key: string, w: number, h: number): [number, number, number, number] {
    const old = this.boxes.get(key);
    if (old) {
      this.g.clearRect(old[0], old[1], old[2], old[3]);
      return old;
    }
    if (this.cx + w + 2 > W) {
      this.cx = 2;
      this.cy += this.rowH + 4;
      this.rowH = 0;
    }
    const r: [number, number, number, number] = [this.cx, this.cy, w, h];
    this.cx += w + 4;
    this.rowH = Math.max(this.rowH, h);
    this.boxes.set(key, r);
    this.uv.set(key, [r[0] / W, r[1] / H, (r[0] + w) / W, (r[1] + h) / H]);
    return r;
  }
  private paint(key: string, w: number, h: number, fn: (g: CanvasRenderingContext2D) => void) {
    const [x, y, pw, ph] = this.slot(key, Math.ceil(w * S), Math.ceil(h * S));
    const g = this.g;
    g.save();
    g.beginPath();
    g.rect(x, y, pw, ph);
    g.clip();
    g.translate(x, y);
    g.scale(S, S);
    fn(g);
    g.restore();
    this.version++;
  }

  private pinShape(g: CanvasRenderingContext2D, fill: string, inner: string, dark: boolean) {
    const p = new Path2D();
    const [x0, y0, s, r] = [4, 4, 42, 10.5];
    const x1 = x0 + s;
    const y1 = y0 + s;
    const m = PIN_W / 2;
    p.moveTo(x0 + r, y0);
    p.arcTo(x1, y0, x1, y1, r);
    p.arcTo(x1, y1, x0, y1, r);
    p.lineTo(m + 9, y1);
    p.quadraticCurveTo(m + 2.2, y1 + 5, m + 0.6, PIN_H - 3);
    p.lineTo(m - 0.6, PIN_H - 3);
    p.quadraticCurveTo(m - 2.2, y1 + 5, m - 9, y1);
    p.arcTo(x0, y1, x0, y0, r);
    p.arcTo(x0, y0, x1, y0, r);
    p.closePath();
    g.save();
    g.shadowColor = 'rgba(10,14,20,.45)';
    g.shadowBlur = 3.4 * S;
    g.shadowOffsetY = 1.2 * S;
    g.fillStyle = fill;
    g.fill(p);
    g.restore();
    if (!dark) {
      const gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, 'rgba(255,255,255,.2)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0)');
      gr.addColorStop(1, 'rgba(0,0,0,.1)');
      g.fillStyle = gr;
      g.fill(p);
    }
    g.strokeStyle = inner;
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(x0 + 2.6, y0 + 2.6, s - 5.2, s - 5.2, r - 2.6);
    g.stroke();
  }
  brandPin(key: string, color: number, glyph: Glyph) {
    this.paint(key, PIN_W, PIN_H, (g) => {
      const ink = inkOn(color);
      this.pinShape(g, hex(color), ink === '#ffffff' ? 'rgba(255,255,255,.42)' : 'rgba(0,0,0,.24)', false);
      drawGlyph(g, glyph, PIN_W / 2, 25, 27, ink);
    });
  }
  darkPin(key: string, glyph: Glyph, color = '#ffffff', size = 25) {
    this.paint(key, PIN_W, PIN_H, (g) => {
      this.pinShape(g, 'rgba(30,33,38,.88)', 'rgba(255,255,255,.34)', true);
      drawGlyph(g, glyph, PIN_W / 2, 25, size, color);
    });
  }
  private signPin(key: string, a: string, b: string, color: string, tag?: Glyph) {
    this.paint(key, PIN_W, PIN_H, (g) => {
      this.pinShape(g, 'rgba(30,33,38,.86)', 'rgba(255,255,255,.34)', true);
      const w = 31;
      const x = PIN_W / 2 - w / 2;
      g.fillStyle = '#d9d4c8';
      g.fillRect(PIN_W / 2 - 9, 8.4, 1.4, 6);
      g.fillRect(PIN_W / 2 + 7.6, 8.4, 1.4, 6);
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(x, 13, w, 24, 2.6);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.75)';
      g.lineWidth = 0.9;
      g.beginPath();
      g.roundRect(x + 1.7, 14.7, w - 3.4, 20.6, 1.6);
      g.stroke();
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `800 8.6px ${this.font}`;
      g.fillText(a, PIN_W / 2, 21);
      g.font = `800 ${b.length > 4 ? 8 : 9.4}px ${this.font}`;
      g.fillText(b, PIN_W / 2, 30);
      if (tag) {
        g.fillStyle = 'rgba(30,33,38,1)';
        g.beginPath();
        g.arc(41, 41, 8, 0, 7);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,.5)';
        g.lineWidth = 0.9;
        g.stroke();
        drawGlyph(g, tag, 41, 41, 10.5, '#fff');
      }
    });
  }

  /** White logo used on signs, planes and roofs. */
  logo(slot: number, glyph: Glyph) {
    const key = `logo${slot}`;
    this.paint(key, 42, 42, (g) => drawGlyph(g, glyph, 21, 21, 38, '#fff'));
    const u = this.uv.get(key)!;
    this.rects.set(u, slot * 4);
  }

  /** A wide sign with a name on it. The picture is five times as wide as high. */
  nameSign(slot: number, text: string) {
    const key = `logo${slot}`;
    this.paint(key, 210, 42, (g) => {
      let f = 34;
      const set = () => (g.font = `800 ${f}px ${this.font}`);
      set();
      while (f > 12 && g.measureText(text).width > 196) {
        f -= 1;
        set();
      }
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.fillText(text, 105, 22.5);
    });
    this.rects.set(this.uv.get(key)!, slot * 4);
  }

  private base() {
    this.signPin('lease', 'FOR', 'LEASE', '#c8473c');
    this.signPin('lot', 'FOR', 'SALE', '#2f6fb3', 'bed');
    this.signPin('garage', 'FOR', 'LEASE', '#c8473c', 'taxi');
    this.signPin('office', 'OFFICE', 'SPACE', '#6a5fa0');
    this.signPin('homesale', 'HOME', 'SALE', '#2c8a63');
    this.darkPin('bank', 'bank', '#9fd8b8');
    this.darkPin('exchange', 'chart-line-up', '#8fd3f2');
    this.darkPin('ibank', 'handshake', '#f1cf83');
    this.darkPin('airport', 'airplane-in-flight', '#a9d4ff');
    this.paint('home', PIN_W, PIN_H, (g) => {
      this.pinShape(g, '#26282e', 'rgba(240,205,125,.8)', true);
      drawGlyph(g, 'house-line', PIN_W / 2, 25, 26, '#f0cd7d');
    });
    this.paint('crane', PIN_W, PIN_H, (g) => {
      this.pinShape(g, '#e7a92f', 'rgba(255,255,255,.5)', false);
      drawGlyph(g, 'hard-hat', PIN_W / 2, 25, 27, '#2b2620');
    });
    const badge = (key: string, bg: string, glyph: Glyph, ink = '#fff') =>
      this.paint(key, 20, 20, (g) => {
        g.shadowColor = 'rgba(0,0,0,.4)';
        g.shadowBlur = 2 * S;
        g.fillStyle = bg;
        g.beginPath();
        g.arc(10, 10, 8, 0, 7);
        g.fill();
        g.shadowBlur = 0;
        g.strokeStyle = '#fff';
        g.lineWidth = 1.3;
        g.stroke();
        drawGlyph(g, glyph, 10, 10, 10, ink);
      });
    badge('b:alert', '#dc4238', 'warning');
    badge('b:good', '#2f9e62', 'thumbs-up');
    badge('b:pays', '#2f9e62', 'trend-up');
    badge('b:build', '#e7a92f', 'hammer', '#2b2620');
    badge('b:event', '#4a78d8', 'envelope-simple');
    badge('b:star', '#d9a32c', 'star');
    this.paint('coin', 18, 18, (g) => {
      const gr = g.createRadialGradient(7, 6, 1, 9, 9, 8.4);
      gr.addColorStop(0, '#fff2b0');
      gr.addColorStop(0.5, '#f4c33c');
      gr.addColorStop(1, '#cf8f1c');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(9, 9, 8, 0, 7);
      g.fill();
      g.strokeStyle = 'rgba(140,86,8,.7)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(9, 9, 5.7, 0, 7);
      g.stroke();
      g.fillStyle = 'rgba(140,86,8,.9)';
      g.font = `800 8px ${this.font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('$', 9, 9.5);
    });
    this.paint('balloons', 44, 62, (g) => {
      const B: [number, number, string][] = [[13, 16, '#e0524a'], [30, 14, '#3f8ad0'], [22, 24, '#f2bd3e'], [12, 28, '#58ab6d'], [32, 28, '#8a6cc0']];
      g.strokeStyle = 'rgba(255,255,255,.75)';
      g.lineWidth = 0.7;
      for (const [x, y] of B) {
        g.beginPath();
        g.moveTo(x, y + 9);
        g.quadraticCurveTo((x + 22) / 2, 46, 22, 61);
        g.stroke();
      }
      for (const [x, y, c] of B) {
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(x, y, 8, 9.6, 0, 0, 7);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.45)';
        g.beginPath();
        g.ellipse(x - 2.6, y - 3.4, 2, 3, 0.5, 0, 7);
        g.fill();
      }
    });
    this.paint('dot', 6, 6, (g) => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.roundRect(1, 1, 4, 4, 0.8);
      g.fill();
    });
    this.paint('ring', 60, 60, (g) => {
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(30, 30, 27, 0, 7);
      g.stroke();
    });
    this.paint('shine', 40, 40, (g) => {
      const gr = g.createRadialGradient(20, 20, 0, 20, 20, 20);
      gr.addColorStop(0, 'rgba(255,255,255,.9)');
      gr.addColorStop(0.3, 'rgba(255,255,255,.32)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 40, 40);
    });
    // digits for floating amounts, white with a dark edge so they can be tinted
    const g = this.g;
    for (const ch of '0123456789+-$.,kMB%') {
      g.font = `800 ${17 * S}px ${this.font}`;
      const w = g.measureText(ch).width / S;
      this.paint(`c:${ch}`, w + 5, 24, (q) => {
        q.font = `800 17px ${this.font}`;
        q.textBaseline = 'middle';
        q.lineJoin = 'round';
        q.strokeStyle = 'rgba(16,20,26,.82)';
        q.lineWidth = 4;
        q.strokeText(ch, 2.5, 12.5);
        q.fillStyle = '#fff';
        q.fillText(ch, 2.5, 12.5);
      });
      this.chars.set(ch, { uv: this.uv.get(`c:${ch}`)!, w });
    }
  }
  /** Neighbourhood names shown when zoomed out. */
  label(key: string, text: string): number {
    const g = this.g;
    const f = `700 13px ${this.font}`;
    g.font = f;
    const w = g.measureText(text).width + 14;
    this.paint(key, w, 24, (q) => {
      q.font = f;
      q.textBaseline = 'middle';
      q.lineJoin = 'round';
      q.strokeStyle = 'rgba(20,24,30,.78)';
      q.lineWidth = 4;
      q.strokeText(text, 7, 12.5);
      q.fillStyle = '#fff';
      q.fillText(text, 7, 12.5);
    });
    return w;
  }
}
