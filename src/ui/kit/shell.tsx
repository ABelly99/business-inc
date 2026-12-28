/** Rooms fill the screen, sheets slide up over them. */
import { createContext } from 'preact';
import { useContext, useEffect, useRef } from 'preact/hooks';
import { back, type Layer, layers, notes, setTab, top } from '../../app/state';
import { buzz } from '../../app/haptics';
import { sfx } from '../../audio/sound';
import type { Glyph } from '../../data/glyphs';
import { cx, Icon, IconBtn, type Kids } from './base';

export const Here = createContext<Layer>({ key: 0, kind: 'room', k: '' });
export const useHere = () => useContext(Here);

export interface TabDef {
  id: string;
  name: string;
  icon: Glyph;
  dot?: number;
}
interface RoomProps {
  tone: string;
  title: string;
  sub?: Kids;
  left?: Kids;
  tabs?: TabDef[];
  children: Kids;
  /** fixed part above the scrolling body */
  head?: Kids;
  foot?: Kids;
  /** covers the whole room, for example while something is signed */
  over?: Kids;
}
export function useTab(tabs: TabDef[]): string {
  const h = useHere();
  return tabs.some((t) => t.id === h.tab) ? (h.tab as string) : tabs[0].id;
}
export function Room({ tone, title, sub, left, tabs, children, head, foot, over }: RoomProps) {
  const h = useHere();
  const body = useRef<HTMLDivElement>(null);
  const tab = tabs ? (tabs.some((t) => t.id === h.tab) ? h.tab : tabs[0].id) : '';
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [tab]);
  return (
    <section class={cx('room', tone, h.out && 'out')} role="dialog" aria-modal="true" aria-label={title}>
      <header class="hd">
        <span>{left}</span>
        <div class="ttl">
          <h1 class="cut">{title}</h1>
          {sub != null && <p class="cut">{sub}</p>}
        </div>
        <IconBtn n="x" label="Close" onClick={back} />
      </header>
      {head}
      <div class="bd" ref={body} tabIndex={0}>{children}</div>
      {foot && <div class="ft">{foot}</div>}
      {tabs && (
        <div class="tabs" role="tablist" aria-label={title}>
          {tabs.map((t) => (
            <button
              type="button"
              role="tab"
              key={t.id}
              class="tab"
              aria-selected={t.id === tab}
              onClick={() => {
                if (t.id === tab) return;
                sfx('tab');
                buzz('tap');
                setTab(h.key, t.id);
              }}
            >
              <Icon n={t.icon} s={25} />
              <span>{t.name}</span>
              {!!t.dot && <span class="dot">{t.dot}</span>}
            </button>
          ))}
        </div>
      )}
      {over}
    </section>
  );
}

interface SheetProps {
  tone: string;
  title?: string;
  sub?: Kids;
  left?: Kids;
  children: Kids;
  foot?: Kids;
  /** no dark veil: the city stays visible and can be touched */
  clear?: boolean;
  label?: string;
  onClose?: () => void;
  /** some sheets must be answered */
  firm?: boolean;
}
export function Sheet({ tone, title, sub, left, children, foot, clear, label, onClose = back, firm }: SheetProps) {
  const h = useHere();
  const el = useRef<HTMLDivElement>(null);
  const d = useRef<{ y: number; t: number; id: number } | null>(null);
  const move = (e: PointerEvent) => {
    if (!d.current || !el.current) return;
    const dy = Math.max(firm ? 0 : -6, e.clientY - d.current.y) * (firm ? 0.15 : 1);
    el.current.style.transform = `translateY(${dy}px)`;
  };
  const up = (e: PointerEvent) => {
    const s = d.current;
    d.current = null;
    if (!s || !el.current) return;
    const dy = e.clientY - s.y;
    const v = dy / Math.max(1, performance.now() - s.t);
    el.current.style.transition = 'transform .22s var(--glide)';
    if (!firm && (dy > 110 || (v > 0.55 && dy > 24))) {
      el.current.style.transform = 'translateY(105%)';
      onClose();
    } else {
      el.current.style.transform = '';
      setTimeout(() => { if (el.current) el.current.style.transition = ''; }, 240);
    }
  };
  return (
    <div class={cx(h.out && 'out')} style={{ position: 'absolute', inset: 0, pointerEvents: clear || h.out ? 'none' : undefined }}>
      <button type="button" class={cx('veil', clear && 'clear')} aria-label="Close" tabIndex={-1} disabled={firm || clear} onClick={onClose} />
      <div ref={el} class={cx('sheet', tone)} role="dialog" aria-modal={!clear} aria-label={label ?? title} style={{ pointerEvents: h.out ? 'none' : 'auto' }} data-sheet={h.k}>
        <div
          class="grab"
          onPointerDown={(e) => {
            d.current = { y: e.clientY, t: performance.now(), id: e.pointerId };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
        {title && (
          <header
            class="sh"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              d.current = { y: e.clientY, t: performance.now(), id: e.pointerId };
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            style={{ touchAction: 'none' }}
          >
            {left}
            <div class="grow">
              <h2 class="t17 w7">{title}</h2>
              {sub != null && <div class="t13 dim">{sub}</div>}
            </div>
            {!firm && <IconBtn n="x" label="Close" onClick={onClose} />}
          </header>
        )}
        <div class="bd" tabIndex={0}>{children}</div>
        {foot && <div class="ft">{foot}</div>}
      </div>
    </div>
  );
}
export function Toasts() {
  return (
    <div class={cx('toasts', !layers.value.length && 'low')} role="status" aria-live="polite">
      {notes.value.map((n) => (
        <div class="toast" key={n.key}>
          <Icon n={n.tone === 'bad' ? 'warning-circle' : n.tone === 'good' ? 'check-circle' : 'info'} s={20} class={`i-${n.tone}`} />
          <span>{n.t}</span>
        </div>
      ))}
    </div>
  );
}
export { top };
