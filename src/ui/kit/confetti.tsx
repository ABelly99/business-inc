/** Paper in the air. Only for the moments that deserve it. */
import { useEffect, useRef } from 'preact/hooks';
import { calm } from '../../app/state';

export function Confetti({ n = 90, from = 0.32, delay = 0 }: { n?: number; from?: number; delay?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    const x = el?.getContext('2d');
    if (!el || !x || calm()) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const k = Math.min(2, devicePixelRatio || 1);
    el.width = w * k;
    el.height = h * k;
    x.scale(k, k);
    const st = getComputedStyle(el);
    const cols = ['--brass-400', '--ivory-50', '--coral-600', '--mint-400', '--sky-400'].map((v) => st.getPropertyValue(v));
    const bits = Array.from({ length: n }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const v = 380 + Math.random() * 520;
      const a = -Math.PI / 2 - side * (0.16 + Math.random() * 0.5);
      return { x: w / 2 - side * w * 0.52, y: h * (from + 0.36), vx: Math.cos(a) * v * (side > 0 ? -1 : -1), vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: 5 + Math.random() * 6, c: cols[i % cols.length], t: Math.random() * 6, side };
    });
    for (const b of bits) b.vx = Math.abs(b.vx) * b.side;
    let id = 0;
    let was = performance.now() + delay;
    const end = was + 4200;
    const step = (t: number) => {
      const d = Math.min(0.034, Math.max(0, (t - was) / 1000));
      if (t > was) was = t;
      x.clearRect(0, 0, w, h);
      if (d > 0 || t >= was) for (const b of bits) {
        b.vy += 720 * d;
        b.vx *= 1 - 1.4 * d;
        b.vy *= 1 - (b.vy > 0 ? 3.4 : 0.9) * d;
        b.t += d * 5;
        b.x += (b.vx + Math.sin(b.t) * 34) * d;
        b.y += b.vy * d;
        b.r += b.vr * d;
        x.save();
        x.translate(b.x, b.y);
        x.rotate(b.r);
        x.scale(1, Math.cos(b.t * 1.7));
        x.fillStyle = b.c;
        x.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66);
        x.restore();
      }
      if (t < end) id = requestAnimationFrame(step);
      else x.clearRect(0, 0, w, h);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={ref} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 3 }} />;
}
