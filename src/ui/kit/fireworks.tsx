/** New Year's Eve over the river: rockets rise behind the skyline and fall apart in five colours. */
import { useEffect, useRef } from 'preact/hooks';
import { calm } from '../../app/state';
import { sfx } from '../../audio/sound';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** seconds left, and how many it had */
  t: number;
  life: number;
  c: string;
  w: number;
  /** how fast it falls, and whether it glitters at the end */
  g: number;
  glitter: boolean;
}
interface Rocket {
  x: number;
  y: number;
  to: number;
  c: number;
  vx: number;
}
const r = (a: number, b: number) => a + Math.random() * (b - a);

export function Fireworks({ show = 11 }: { show?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const x = el?.getContext('2d');
    if (!el || !x) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const k = Math.min(1.5, devicePixelRatio || 1);
    el.width = w * k;
    el.height = h * k;
    x.scale(k, k);
    x.lineCap = 'round';
    const st = getComputedStyle(el);
    const cols = ['--brass-300', '--coral-400', '--sky-400', '--mint-400', '--ivory-50'].map((v) => st.getPropertyValue(v).trim());
    let sparks: Spark[] = [];
    let rockets: Rocket[] = [];
    let next = 0.25;
    let time = 0;
    let turn = 0;
    let quiet = false;
    const burst = (q: Rocket) => {
      const kind = turn++ % 4;
      const c = cols[q.c];
      const other = cols[(q.c + 2) % cols.length];
      const n = kind === 1 ? 46 : 74;
      const size = r(0.8, 1.15) * w;
      for (let i = 0; i < n; i++) {
        // a ball, a ring, a ball in a ball, a golden willow
        const a = kind === 1 ? (i / n) * 6.2832 : r(0, 6.2832);
        const v = kind === 1 ? 0.62 : kind === 2 && i % 3 === 0 ? 0.3 : Math.sqrt(Math.random()) * 0.78;
        const life = kind === 3 ? r(1.7, 2.5) : r(0.9, 1.5);
        sparks.push({
          x: q.x, y: q.y, vx: Math.cos(a) * v * size, vy: Math.sin(a) * v * size * (kind === 1 ? 0.55 : 1), t: life, life,
          c: kind === 3 ? cols[0] : kind === 2 && i % 3 === 0 ? other : c, w: kind === 3 ? 1.6 : 2.5, g: kind === 3 ? 74 : 46, glitter: kind !== 1 && i % 4 === 0,
        });
      }
      // the light that falls on the roofs
      const f = x.createRadialGradient(q.x, q.y, 0, q.x, q.y, w * 0.62);
      f.addColorStop(0, c);
      f.addColorStop(1, 'transparent');
      x.globalAlpha = 0.3;
      x.fillStyle = f;
      x.fillRect(0, 0, w, h);
      // and the white heart of the explosion
      const heart = x.createRadialGradient(q.x, q.y, 0, q.x, q.y, 34);
      heart.addColorStop(0, cols[4]);
      heart.addColorStop(1, 'transparent');
      x.globalAlpha = 1;
      x.fillStyle = heart;
      x.fillRect(q.x - 34, q.y - 34, 68, 68);
      x.globalAlpha = 1;
      if (!quiet) sfx('boom', Math.random());
    };
    let id = 0;
    let was = performance.now();
    const draw = (d: number) => {
      time += d;
      // what was drawn before fades, so that every spark pulls a tail
      x.globalCompositeOperation = 'destination-out';
      x.globalAlpha = 1 - Math.exp(-5.6 * d);
      x.fillStyle = cols[0];
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'lighter';
      if (time > next && time < 60) {
        rockets.push({ x: w * r(0.16, 0.84), y: h * 0.66, to: h * r(0.2, 0.46), c: Math.floor(r(0, cols.length)), vx: r(-14, 14) });
        next = time + (time < show ? r(0.28, 0.72) : r(1.8, 3.4));
      }
      for (const q of rockets) {
        const y = q.y;
        q.y -= Math.max(70, (q.y - q.to) * 3.1) * d + 40 * d;
        q.x += q.vx * d;
        x.globalAlpha = 0.75;
        x.strokeStyle = cols[0];
        x.lineWidth = 1.6;
        x.beginPath();
        x.moveTo(q.x, y);
        x.lineTo(q.x, q.y);
        x.stroke();
        if (q.y <= q.to) burst(q);
      }
      rockets = rockets.filter((q) => q.y > q.to);
      const drag = Math.exp(-2.5 * d);
      for (const s of sparks) {
        const [px, py] = [s.x, s.y];
        s.vx *= drag;
        s.vy = s.vy * drag + s.g * d;
        s.x += s.vx * d;
        s.y += s.vy * d;
        s.t -= d;
        const u = Math.max(0, s.t / s.life);
        x.globalAlpha = s.glitter && u < 0.45 ? (Math.random() < 0.5 ? 0.95 : 0.1) : Math.min(1, u * 1.7);
        // white hot at first, then in its colour
        x.strokeStyle = u > 0.86 ? cols[4] : s.c;
        x.lineWidth = s.w * (0.5 + u * 0.5);
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(s.x, s.y);
        x.stroke();
      }
      sparks = sparks.filter((s) => s.t > 0);
      x.globalAlpha = 1;
    };
    if (calm()) {
      // without motion the sky shows one still picture
      next = Infinity;
      quiet = true;
      for (const [u, v, c] of [[0.24, 0.3, 0], [0.7, 0.2, 1], [0.52, 0.42, 2]]) burst({ x: w * u, y: h * v, to: 0, c, vx: 0 });
      for (let i = 0; i < 20; i++) draw(1 / 30);
      return;
    }
    const step = (now: number) => {
      const d = Math.min(0.04, (now - was) / 1000);
      was = now;
      draw(d);
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas class="sky" ref={ref} role="img" aria-label="Fireworks" />;
}
