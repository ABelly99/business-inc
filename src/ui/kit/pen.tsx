/** Handwriting: every name has its own signature, always the same one. */
import { useMemo } from 'preact/hooks';

const UP = 'bdfhklt';
const DOWN = 'gjpqyz';
/** Turns a name into something that looks like handwriting. */
export function pen(name: string): string {
  const s = name.trim().toLowerCase().replace(/[^a-z ]/g, 'n').slice(0, 14) || 'boss';
  const w = Math.min(24, 200 / s.length);
  let x = 6;
  let p = `M${x} 62`;
  let h = 7;
  [...s].forEach((ch, i) => {
    h = (h * 31 + ch.charCodeAt(0)) % 97;
    const j = (h % 9) - 4;
    if (ch === ' ') {
      x += w * 0.7;
      p += ` M${x} 58`;
      return;
    }
    const first = i === 0 || s[i - 1] === ' ';
    const up = first ? 48 : UP.includes(ch) ? 38 : 15 + j;
    const dn = DOWN.includes(ch) ? 18 : 0;
    const k = first ? 1.5 : 1;
    p += ` C${x + w * 0.7 * k} ${60 - up} ${x + w * 1.05 * k} ${50 - up} ${x + w * 0.42 * k} ${54 - up * 0.3}`;
    p += ` S${x + w * 0.3 * k} ${66 + dn} ${x + w * k} ${60 + j * 0.4}`;
    x += w * k;
  });
  return `${p} q14 -10 24 -2 C${x + 10} 74 ${x * 0.5} 76 ${Math.max(10, x * 0.22)} 73`;
}
/** Writes itself when it appears. */
export function Signature({ name, rule }: { name: string; rule?: boolean }) {
  const d = useMemo(() => pen(name), [name]);
  return (
    <svg class="signature" viewBox="-6 0 252 84" aria-hidden="true">
      {rule && <path d="M0 70H240" stroke="currentColor" stroke-width="1" opacity=".35" />}
      <path class="ink" d={d} pathLength={1} fill="none" stroke="var(--pen)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}
