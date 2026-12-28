/** Charts for a small screen: few marks, one axis, a value under the finger. */
import { useId, useRef, useState } from 'preact/hooks';
import { buzz } from '../../app/haptics';
import { money } from '../../sim/say';
import type { Kids } from './base';

const W = 340;
const nice = (x: number) => {
  if (x <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(x));
  const m = x / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
};
function useScrub(n: number) {
  const [i, set] = useState<number | null>(null);
  const el = useRef<HTMLDivElement>(null);
  const at = (e: PointerEvent, l: number, r: number) => {
    const b = el.current!.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * W;
    return Math.max(0, Math.min(n - 1, Math.round(((x - l) / (W - l - r)) * (n - 1))));
  };
  const on = (l: number, r: number, cell = false) => ({
    onPointerDown: (e: PointerEvent) => {
      const b = el.current!.getBoundingClientRect();
      const x = ((e.clientX - b.left) / b.width) * W;
      set(cell ? Math.max(0, Math.min(n - 1, Math.floor(((x - l) / (W - l - r)) * n))) : at(e, l, r));
    },
    onPointerMove: (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && i === null) return;
      const b = el.current!.getBoundingClientRect();
      const x = ((e.clientX - b.left) / b.width) * W;
      const k = cell ? Math.max(0, Math.min(n - 1, Math.floor(((x - l) / (W - l - r)) * n))) : at(e, l, r);
      if (k !== i) {
        buzz('tick');
        set(k);
      }
    },
    onPointerUp: () => set(null),
    onPointerLeave: () => set(null),
    onPointerCancel: () => set(null),
  });
  return { el, i, on };
}
const Tip = ({ x, children }: { x: number; children: Kids }) => (
  <div class="tip" style={{ left: `${(x / W) * 100}%`, transform: `translateX(${x < W * 0.22 ? '-10%' : x > W * 0.78 ? '-90%' : '-50%'})` }}>{children}</div>
);

/** A tiny line without axes for lists. */
export function Spark({ d, w = 72, h = 26, tone }: { d: number[]; w?: number; h?: number; tone?: 'good' | 'bad' }) {
  if (d.length < 2) return <svg width={w} height={h} aria-hidden="true" />;
  const lo = Math.min(...d);
  const hi = Math.max(...d);
  const y = (v: number) => 3 + (h - 6) * (1 - (v - lo) / Math.max(1e-9, hi - lo));
  const x = (i: number) => 2 + ((w - 6) * i) / (d.length - 1);
  const k = Math.max(1, Math.floor(d.length / 40));
  const pts = d.map((v, i) => [x(i), y(v), i] as const).filter(([, , i]) => i % k === 0 || i === d.length - 1);
  const col = tone === 'bad' ? 'var(--bad)' : tone === 'good' ? 'var(--good)' : 'var(--accent)';
  return (
    <svg width={w} height={h} aria-hidden="true" style={{ flex: 'none' }}>
      <polyline fill="none" stroke={col} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points={pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')} />
      <circle cx={x(d.length - 1)} cy={y(d[d.length - 1])} r="2.600" fill={col} />
    </svg>
  );
}

interface LineProps {
  d: number[];
  h?: number;
  /** text for the point under the finger */
  name: (i: number) => string;
  fmt?: (v: number) => string;
  label: string;
  tone?: 'good' | 'bad';
  /** dashed reference line with a name */
  mark?: { v: number; name: string };
  ends?: [string, string];
}
export function Line({ d, h = 150, name, fmt = money, label, tone, mark, ends }: LineProps) {
  const id = useId();
  const n = d.length;
  const { el, i, on } = useScrub(n);
  if (n < 2) return <p class="t13 dim3 center" style={{ padding: '24px 0' }}>The line starts after the second week.</p>;
  let lo = Math.min(...d, mark?.v ?? Infinity);
  let hi = Math.max(...d, mark?.v ?? -Infinity);
  if (hi - lo < Math.abs(hi) * 0.02) {
    hi += Math.abs(hi) * 0.01 + 1e-6;
    lo -= Math.abs(lo) * 0.01 + 1e-6;
  }
  const pad = (hi - lo) * 0.12;
  hi += pad;
  lo = lo >= 0 && lo - pad < 0 ? 0 : lo - pad;
  const R = 8;
  const y = (v: number) => 6 + (h - 24) * (1 - (v - lo) / (hi - lo));
  const x = (k: number) => 2 + ((W - R - 2) * k) / (n - 1);
  const col = tone === 'bad' ? 'var(--bad)' : tone === 'good' ? 'var(--good)' : 'var(--accent)';
  const step = Math.max(1, Math.floor(n / 170));
  const pts = d.map((v, k) => [x(k), y(v), k] as const).filter(([, , k]) => k % step === 0 || k === n - 1);
  const path = pts.map(([a, b], k) => `${k ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join('');
  const s = i ?? n - 1;
  // each number of the scale stands where the line leaves most room: left or right, above or below its own rule
  const busy = (v: number, right: boolean, low: boolean) => {
    const [from, to] = right ? [W - 58, W] : [0, 52];
    const [top, end] = low ? [y(v) - 1, y(v) + 17] : [y(v) - 18, y(v) + 2];
    return pts.reduce((t, [a, b], k) => {
      const [c, e] = pts[k + 1] ?? [a, b];
      return t + (c >= from && a <= to && Math.max(b, e) > top && Math.min(b, e) < end ? Math.max(0.5, Math.min(c, to) - Math.max(a, from)) : 0);
    }, 0);
  };
  const spots = [[false, false], [true, false], [false, true], [true, true]] as const;
  const rows = [0.2, 0.5, 0.8].map((k) => {
    const v = lo + (hi - lo) * k;
    const load = spots.map(([right, low]) => busy(v, right, low));
    const [right, low] = spots[load.indexOf(Math.min(...load))];
    return { v, right, low };
  });
  return (
    <div class="chart" ref={el} {...on(2, R)}>
      {i !== null && <Tip x={x(i)}>{fmt(d[i])} <span style={{ opacity: 0.65 }}>{name(i)}</span></Tip>}
      <svg viewBox={`0 0 ${W} ${h}`} role="img" aria-label={`${label}: from ${fmt(d[0])} to ${fmt(d[n - 1])}`}>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color={col} stop-opacity=".22" />
            <stop offset="1" stop-color={col} stop-opacity="0" />
          </linearGradient>
        </defs>
        {rows.map(({ v }) => <line class="grid" key={v} x1="0" x2={W} y1={y(v)} y2={y(v)} />)}
        <path d={`${path}L${x(n - 1)} ${h - 18}L2 ${h - 18}Z`} fill={`url(#${id})`} />
        {mark && (
          <g>
            <line x1="0" x2={W} y1={y(mark.v)} y2={y(mark.v)} stroke="var(--text-2)" stroke-width="1.500" stroke-dasharray="4 4" />
            <text x={W} y={y(mark.v) - 5} text-anchor="end" style={{ fill: 'var(--text-2)' }}>{mark.name}</text>
          </g>
        )}
        <path d={path} fill="none" stroke={col} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
        {rows.map(({ v, right, low }) => <text class="halo" key={v} x={right ? W - 1 : 1} text-anchor={right ? 'end' : 'start'} y={y(v) + (low ? 13 : -4)}>{fmt(v)}</text>)}
        {i !== null && <line x1={x(s)} x2={x(s)} y1="4" y2={h - 18} stroke="var(--text-3)" stroke-width="1" />}
        <circle cx={x(s)} cy={y(d[s])} r="5" fill={col} stroke="var(--room)" stroke-width="2" />
        {ends && <><text x="1" y={h - 3}>{ends[0]}</text><text x={W} y={h - 3} text-anchor="end">{ends[1]}</text></>}
      </svg>
    </div>
  );
}

/** Columns that may go below zero. The last one is the current period. */
export function Bars({ d, h = 130, name, fmt = money, label, short, keep = false }: { d: number[]; h?: number; name: (i: number) => string; fmt?: (v: number) => string; label: string; short?: (i: number) => string; keep?: boolean }) {
  const n = d.length;
  const { el, i, on } = useScrub(n);
  if (!n) return <p class="t13 dim3 center" style={{ padding: '24px 0' }}>The first result comes with the next week.</p>;
  const hi = nice(Math.max(...d, 0) || (Math.min(...d) < 0 ? 0.0001 : 1));
  const lo = Math.min(...d, 0);
  const low = lo < 0 ? -nice(-lo) : 0;
  const foot = short ? 16 : 2;
  const y = (v: number) => 14 + (h - 16 - foot) * (1 - (v - low) / (hi - low));
  const cell = W / Math.max(n, 6);
  const bw = Math.min(24, cell - 3);
  // the scale stands where no column is in the way
  const right = { x: W - 1, 'text-anchor': 'end' as const };
  const side = cell * n < W * 0.8 ? right : { x: 1 };
  const under = Math.ceil(48 / cell);
  const deep = (v: number) => v < 0 && y(v) > y(low) - 17;
  const lowSide = side === right || !d.slice(0, under).some(deep) || d.slice(-under).some(deep) ? side : right;
  const bar = (v: number, k: number) => {
    const x0 = cell * k + (cell - bw) / 2;
    const a = y(0);
    const b = y(v);
    const r = Math.min(4, Math.abs(b - a), bw / 2);
    const s = v >= 0 ? 1 : -1;
    return `M${x0} ${a}V${b + s * r}Q${x0} ${b} ${x0 + r} ${b}H${x0 + bw - r}Q${x0 + bw} ${b} ${x0 + bw} ${b + s * r}V${a}Z`;
  };
  return (
    <div class="chart" ref={el} {...on(0, W - cell * n, true)}>
      {i !== null && <Tip x={cell * (i + 0.5)}>{fmt(d[i])} <span style={{ opacity: 0.65 }}>{name(i)}</span></Tip>}
      <svg viewBox={`0 0 ${W} ${h}`} role="img" aria-label={`${label}, latest ${fmt(d[n - 1])}`}>
        <line class="grid" x1="0" x2={W} y1={y(hi)} y2={y(hi)} />
        <text {...side} y={y(hi) - 4}>{fmt(hi)}</text>
        {low < 0 && <><line class="grid" x1="0" x2={W} y1={y(low)} y2={y(low)} /><text {...lowSide} y={y(low) - 4}>{fmt(low)}</text></>}
        {d.map((v, k) => (
          <path key={k} d={bar(v, k)} fill={v < 0 ? 'var(--bad)' : 'var(--accent)'} opacity={i === null ? (k === n - 1 || keep ? 1 : 0.55) : i === k ? 1 : 0.4} />
        ))}
        <line class="zero" x1="0" x2={W} y1={y(0)} y2={y(0)} />
        {short && d.map((_, k) => {
          const t = short(k);
          const edge = t.length > 6 && (k === 0 || k === n - 1);
          return <text key={k} x={edge ? (k === 0 ? 0 : cell * n) : cell * (k + 0.5)} y={h - 2} text-anchor={edge ? (k === 0 ? 'start' : 'end') : 'middle'}>{t}</text>;
        })}
      </svg>
    </div>
  );
}

const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)'];
export interface Part {
  name: string;
  v: number;
  /** fixed colour slot, so that a part keeps its colour when others disappear */
  c?: number;
}
export const slotColor = (i: number) => SERIES[i] ?? 'var(--s0)';
/** One bar cut into parts, with a legend that doubles as the table. */
export function Parts({ d, fmt = money, total }: { d: Part[]; fmt?: (v: number) => string; total?: Kids }) {
  const all = d.map((p, i) => ({ ...p, col: slotColor(p.c ?? i) })).filter((p) => p.v > 0);
  const sum = all.reduce((t, p) => t + p.v, 0) || 1;
  return (
    <div class="stack">
      <div class="parts" role="img" aria-label={all.map((p) => `${p.name} ${Math.round((p.v / sum) * 100)} %`).join(', ')}>
        {all.map((p) => <span key={p.name} style={{ flex: `${Math.max(p.v / sum, 0.008)} 0 0`, background: p.col }} />)}
      </div>
      <div>
        {all.map((p) => (
          <div class="kv" key={p.name}>
            <span class="dim"><i style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '2px', background: p.col, marginRight: '8px' }} />{p.name}</span>
            <span class="w6">{fmt(p.v)}</span>
          </div>
        ))}
        {total}
      </div>
    </div>
  );
}
/** Costs side by side: one colour, longest first. */
export function Ranked({ d, fmt = money, of }: { d: { name: Kids; v: number; key: string }[]; fmt?: (v: number) => string; of?: number }) {
  const max = Math.max(...d.map((x) => x.v), 1e-9);
  return (
    <div class="stack">
      {d.filter((x) => x.v > 0).sort((a, b) => b.v - a.v).map((x) => (
        <div key={x.key}>
          <div class="row between t14"><span class="dim">{x.name}</span><span class="w6 num">{fmt(x.v)}{of ? <span class="dim3"> {Math.round((x.v / of) * 100)} %</span> : null}</span></div>
          <div style={{ height: '8px', marginTop: '4px', width: `${Math.max(1.5, (x.v / max) * 100)}%`, background: 'var(--accent)', borderRadius: '0 4px 4px 0' }} />
        </div>
      ))}
    </div>
  );
}
/** Shares of a whole as a ring, at most six parts. */
export function Donut({ d, s = 128, children }: { d: Part[]; s?: number; children?: Kids }) {
  const sum = d.reduce((t, p) => t + Math.max(0, p.v), 0) || 1;
  const r = s / 2 - 11;
  const l = 2 * Math.PI * r;
  let at = 0;
  return (
    <div style={{ position: 'relative', width: `${s}px`, height: `${s}px`, flex: 'none', display: 'grid', placeItems: 'center' }}>
      <svg width={s} height={s} style={{ position: 'absolute', transform: 'rotate(-90deg)' }} role="img" aria-label={d.map((p) => `${p.name} ${Math.round((p.v / sum) * 100)} %`).join(', ')}>
        {d.map((p, i) => {
          const len = (Math.max(0, p.v) / sum) * l;
          const gap = d.filter((q) => q.v > 0).length > 1 ? 2 : 0;
          const o = at;
          at += len;
          return len > 0.2 ? <circle key={p.name} cx={s / 2} cy={s / 2} r={r} fill="none" stroke={slotColor(p.c ?? i)} stroke-width="20" stroke-dasharray={`${Math.max(0.6, len - gap)} ${l}`} stroke-dashoffset={-o} /> : null;
        })}
      </svg>
      <div class="center">{children}</div>
    </div>
  );
}
