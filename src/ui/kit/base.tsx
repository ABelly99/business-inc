/** The small parts that every screen is made of. */
import type { ComponentChildren, CSSProperties } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { buzz } from '../../app/haptics';
import { calm } from '../../app/state';
import { type Sfx, sfx } from '../../audio/sound';
import { inkOn } from '../../city/atlas';
import { GLYPHS, type Glyph } from '../../data/glyphs';
import { cents, money, pct } from '../../sim/say';

export type Kids = ComponentChildren;
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function Icon({ n, s = 20, class: k }: { n: Glyph; s?: number; class?: string }) {
  return (
    <svg class={k} width={s} height={s} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
      <path d={GLYPHS[n]} />
    </svg>
  );
}

/** Company sign: the colour and symbol that the player or a rival has chosen. */
export function Logo({ c, s = 44 }: { c: { color: number; glyph: Glyph; name?: string }; s?: number }) {
  return (
    <span class="logo" style={{ width: `${s}px`, height: `${s}px`, background: hex(c.color), color: inkOn(c.color) }}>
      <Icon n={c.glyph} s={Math.round(s * 0.6)} />
    </span>
  );
}

interface BtnProps {
  children: Kids;
  onClick?: () => void;
  icon?: Glyph;
  sub?: Kids;
  kind?: 'accent' | 'dark' | 'brass' | 'red' | 'quiet';
  size?: 'small' | 'big';
  wide?: boolean;
  disabled?: boolean;
  sound?: Sfx | null;
  label?: string;
  id?: string;
}
export function Btn({ children, onClick, icon, sub, kind, size, wide, disabled, sound = 'key', label, id }: BtnProps) {
  return (
    <button
      type="button"
      id={id}
      class={cx('btn', kind !== 'accent' && kind, size, wide && 'wide')}
      disabled={disabled}
      aria-label={label}
      onPointerDown={() => !disabled && buzz('tap')}
      onClick={() => {
        if (sound) sfx(sound);
        onClick?.();
      }}
    >
      {icon && <Icon n={icon} s={size === 'small' ? 17 : 21} />}
      <span>
        {children}
        {sub != null && <span class="sub">{sub}</span>}
      </span>
    </button>
  );
}
export function IconBtn({ n, label, onClick, dot, bare, s = 22, id }: { n: Glyph; label: string; onClick: () => void; dot?: number; bare?: boolean; s?: number; id?: string }) {
  return (
    <button type="button" id={id} class={cx('ib', bare && 'bare')} aria-label={dot ? `${label}, ${dot} new` : label} onClick={onClick}>
      <Icon n={n} s={s} />
      {!!dot && <span class="dot">{dot > 99 ? '99' : dot}</span>}
    </button>
  );
}

type Fmt = 'money' | 'full' | 'int' | 'pct' | 'cents';
const show = (v: number, f: Fmt) => (f === 'money' ? money(v) : f === 'cents' ? cents(v) : f === 'full' ? money(v, true) : f === 'pct' ? pct(v) : Math.round(v).toLocaleString('en-US'));
/** A number that counts to its new value. `from` lets it start somewhere else the first time. */
export function Num({ v, f = 'money', from, ms = 620, tick, class: k, delay = 0 }: { v: number; f?: Fmt; from?: number; ms?: number; tick?: boolean; class?: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const was = useRef(from ?? v);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const a = was.current;
    was.current = v;
    if (a === v || calm() || !Number.isFinite(v)) {
      el.textContent = show(v, f);
      return;
    }
    let id = 0;
    let last = '';
    const t0 = performance.now() + delay;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / ms));
      const s = show(p >= 1 ? v : a + (v - a) * (1 - (1 - p) ** 3), f);
      if (s !== last) {
        el.textContent = s;
        if (tick && last && p < 1) sfx('count', p);
        last = s;
      }
      if (p < 1) id = requestAnimationFrame(step);
    };
    el.textContent = show(a, f);
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [v, f]);
  return <span ref={ref} class={k} />;
}
export function Delta({ v, f = 'money', flip, zero = 'no change' }: { v: number; f?: Fmt; flip?: boolean; zero?: string }) {
  const s = show(Math.abs(v), f);
  if (!Number.isFinite(v) || /^[−-]?\$?0(\s%)?$/.test(s)) return <span class="dim3">{zero}</span>;
  const good = flip ? v < 0 : v > 0;
  return (
    <span class={cx('num', good ? 'good' : 'bad')} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
      <Icon n={v > 0 ? 'arrow-up' : 'arrow-down'} s={13} />
      {s}
    </span>
  );
}

export function Stars({ v, s = 15 }: { v: number; s?: number }) {
  const r = Math.round(v * 2) / 2;
  return (
    <span class="stars" role="img" aria-label={`${v.toFixed(1)} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} style={{ position: 'relative', width: `${s}px`, height: `${s}px` }}>
          <Icon n="star" s={s} class="off" />
          {r >= i - 0.5 && (
            <span style={{ position: 'absolute', inset: '0 auto 0 0', width: r >= i ? '100%' : '50%', overflow: 'hidden' }}>
              <Icon n="star" s={s} />
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
export function Bar({ v, tone, thin, mark }: { v: number; tone?: 'good' | 'bad' | 'warn'; thin?: boolean; mark?: number }) {
  return (
    <div class={cx('bar', tone, thin && 'thin')}>
      <i style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }} />
      {mark != null && <b style={{ position: 'absolute', top: 0, bottom: 0, width: '2px', left: `${mark * 100}%`, background: 'var(--text)' }} />}
    </div>
  );
}
/** Progress around a picture. */
export function Ring({ v, s = 52, w = 5, children, color = 'var(--accent)' }: { v: number; s?: number; w?: number; children?: Kids; color?: string }) {
  const r = (s - w) / 2;
  const l = 2 * Math.PI * r;
  return (
    <span style={{ position: 'relative', width: `${s}px`, height: `${s}px`, display: 'grid', placeItems: 'center', flex: 'none' }}>
      <svg width={s} height={s} style={{ position: 'absolute', transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke="var(--well-2)" stroke-width={w} />
        <circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke={color} stroke-width={w} stroke-linecap="round" stroke-dasharray={`${l * Math.max(0.001, Math.min(1, v))} ${l}`} style={{ transition: 'stroke-dasharray .7s var(--glide)' }} />
      </svg>
      {children}
    </span>
  );
}

export const H = ({ children, side }: { children: Kids; side?: Kids }) => (
  <h2 class="h">
    <span>{children}</span>
    {side != null && <small>{side}</small>}
  </h2>
);
export const KV = ({ k, v, sum, tone }: { k: Kids; v: Kids; sum?: boolean; tone?: 'good' | 'bad' }) => (
  <div class={cx('kv', sum && 'sum')}>
    <span class={sum ? '' : 'dim'}>{k}</span>
    <span class={cx('w6', tone)}>{v}</span>
  </div>
);
export const Empty = ({ icon, title, children }: { icon: Glyph; title: string; children?: Kids }) => (
  <div class="empty">
    <Icon n={icon} s={36} class="dim3" />
    <b class="t17" style={{ color: 'var(--text)' }}>{title}</b>
    {children}
  </div>
);
export function Li({ children, onClick, go = true, label, class: k }: { children: Kids; onClick?: () => void; go?: boolean; label?: string; class?: string }) {
  if (!onClick) return <div class={cx('li', k)}>{children}</div>;
  return (
    <button type="button" class={cx('li', k)} onClick={onClick} aria-label={label}>
      {children}
      {go && <Icon n="caret-right" s={16} class="go" />}
    </button>
  );
}

export function Seg<T extends string | number>({ items, v, onPick, accent, label }: { items: readonly { id: T; name: Kids; label?: string }[]; v: T; onPick: (id: T) => void; accent?: boolean; label: string }) {
  return (
    <div class={cx('seg', accent && 'accent')} role="radiogroup" aria-label={label}>
      {items.map((i) => (
        <button
          type="button"
          role="radio"
          key={i.id}
          aria-checked={i.id === v}
          aria-label={i.label}
          onClick={() => {
            if (i.id === v) return;
            sfx('tab');
            buzz('tap');
            onPick(i.id);
          }}
        >
          {i.name}
        </button>
      ))}
    </div>
  );
}
/** Nothing, a little, normal, a lot. */
export function Levels({ v, onPick, label }: { v: number; onPick: (l: 0 | 1 | 2 | 3) => void; label: string }) {
  return (
    <div class="lvl" role="radiogroup" aria-label={label}>
      {([0, 1, 2, 3] as const).map((l) => (
        <button
          type="button"
          role="radio"
          key={l}
          class={l <= v && (l > 0 || v === 0) ? 'on' : ''}
          aria-checked={l === v}
          aria-label={['Off', 'A little', 'Normal', 'A lot'][l]}
          onClick={() => {
            sfx('tick', l / 3);
            buzz('tap');
            onPick(l);
          }}
        >
          {l ? <i /> : <span>Off</span>}
        </button>
      ))}
    </div>
  );
}
export function Switch({ on, onFlip, label }: { on: boolean; onFlip: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      class="sw"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => {
        sfx('tab');
        buzz('tap');
        onFlip(!on);
      }}
    />
  );
}

/** Runs a function every time a value changes, but not the first time. */
export function useChange<T>(v: T, f: (was: T) => void) {
  const was = useRef(v);
  useEffect(() => {
    if (was.current !== v) {
      const w = was.current;
      was.current = v;
      f(w);
    }
  }, [v]);
}
export type Css = CSSProperties;
