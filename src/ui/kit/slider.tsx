/** A slider for thumbs: tap anywhere, drag sideways, scroll past it without changing anything. */
import { useRef, useState } from 'preact/hooks';
import { buzz } from '../../app/haptics';
import { sfx } from '../../audio/sound';
import type { Kids } from './base';
import { cx } from './base';

interface Props {
  v: number;
  min: number;
  max: number;
  step?: number;
  /** while the finger moves */
  onInput: (v: number) => void;
  /** when the finger is lifted */
  onDone?: (v: number) => void;
  label: string;
  text?: string;
  /** small lines on the rail, for example the usual price */
  marks?: number[];
  disabled?: boolean;
  /** larger numbers grow faster: useful for money */
  log?: boolean;
}
export function Slider({ v, min, max, step = 1, onInput, onDone, label, text, marks = [], disabled, log }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const drag = useRef<{ x: number; y: number; id: number; off: number; live: boolean; v: number } | null>(null);
  const span = max - min;
  const toP = (x: number) => (span <= 0 ? 0 : log ? Math.sqrt(Math.max(0, (x - min) / span)) : (x - min) / span);
  const fromP = (p: number) => min + (log ? p * p : p) * span;
  const snap = (x: number) => {
    const s = Math.round((x - min) / step) * step + min;
    return Math.max(min, Math.min(max, Math.abs(max - x) < step * 0.5 ? max : Number(s.toFixed(6))));
  };
  const p = Math.max(0, Math.min(1, toP(v)));
  const at = (cx: number) => {
    const r = el.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (cx - r.left - 15) / Math.max(1, r.width - 30)));
  };
  const put = (x: number) => {
    const n = snap(x);
    const d = drag.current;
    if (d && n === d.v) return;
    if (!d && n === v) return;
    if (d) d.v = n;
    sfx('tick', toP(n));
    buzz('tick');
    onInput(n);
  };
  const pos = (q: number) => `calc(15px + (100% - 30px) * ${q})`;
  return (
    <div
      ref={el}
      class={cx('sl', on && 'on')}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={v}
      aria-valuetext={text}
      aria-disabled={disabled}
      onPointerDown={(e) => {
        const q = at(e.clientX);
        const near = Math.abs(q - p) * (el.current!.clientWidth - 30) < 30;
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, off: near ? p - q : 0, live: false, v };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        if (!d.live) {
          if (Math.abs(e.clientX - d.x) < 4) return;
          d.live = true;
          setOn(true);
          el.current!.setPointerCapture(e.pointerId);
        }
        put(fromP(Math.max(0, Math.min(1, at(e.clientX) + d.off))));
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (!d) return;
        if (!d.live && Math.abs(e.clientY - d.y) < 8) {
          d.off = 0;
          put(fromP(at(e.clientX)));
        }
        const end = d.v;
        drag.current = null;
        setOn(false);
        if (end !== v || d.live) onDone?.(end);
      }}
      onPointerCancel={() => {
        const d = drag.current;
        drag.current = null;
        setOn(false);
        if (d?.live) onDone?.(d.v);
      }}
      onKeyDown={(e) => {
        const k = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: step * 10, PageDown: -step * 10 }[e.key];
        const to = e.key === 'Home' ? min : e.key === 'End' ? max : k ? v + k : null;
        if (to === null) return;
        e.preventDefault();
        const n = snap(to);
        onInput(n);
        onDone?.(n);
      }}
    >
      <div class="rail">
        <div class="fill" style={{ width: pos(p) }} />
      </div>
      {marks.map((m) => (
        <span key={m} class="mark" style={{ left: pos(Math.max(0, Math.min(1, toP(m)))) }} />
      ))}
      <span class="knob" style={{ left: pos(p) }} />
    </div>
  );
}
/** Name and value above a slider. */
export function Dial(props: Props & { name: Kids; value: Kids; note?: Kids }) {
  return (
    <div>
      <div class="row between base">
        <span class="t14 w6 dim">{props.name}</span>
        <span class="t17 w7 num">{props.value}</span>
      </div>
      <Slider {...props} />
      {props.note != null && <p class="t13 dim" style={{ marginTop: '-4px' }}>{props.note}</p>}
    </div>
  );
}
