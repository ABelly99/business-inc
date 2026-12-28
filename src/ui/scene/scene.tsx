/** The illustrated room at the top of a screen. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { calm } from '../../app/state';
import { keyOf, sampleOf, type Shot, shotOf } from '../../scenes/make';
import { stage } from '../../scenes/stage';
import type { Company, Industry, Unit } from '../../sim/types';

/** Rooms can lie on top of each other, but there is only one stage: the newest picture gets it. */
const stack: { show: () => void; hide: () => void }[] = [];

export function Picture({ make, k, serve, class: cls }: { make: () => Shot | null; k: string; serve?: string; class?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const shot = useMemo(make, [k]);
  const now = useRef(shot);
  now.current = shot;
  const [tips, setTips] = useState<{ id: number; x: number; y: number }[]>([]);
  const pay = useRef(serve);
  pay.current = serve;
  useEffect(() => {
    const st = stage();
    const box = el.current;
    if (!st || !box) return;
    let seen = true;
    let n = 0;
    const size = () => st.canvas.parentNode === box && st.resize(box.clientWidth, box.clientHeight);
    const ro = new ResizeObserver(size);
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (st.canvas.parentNode !== box) return;
      if (seen && !document.hidden) st.start();
      else st.stop();
    });
    const me = {
      show() {
        box.prepend(st.canvas);
        st.still = calm();
        st.onServe = (x, y) => {
          if (!pay.current || calm()) return;
          const id = ++n;
          setTips((t) => [...t.slice(-2), { id, x, y }]);
          setTimeout(() => setTips((t) => t.filter((q) => q.id !== id)), 1500);
        };
        size();
        if (now.current) st.show(now.current.room, now.current.glyph);
        if (seen) st.start();
      },
      hide() {
        st.stop();
      },
    };
    const vis = () => (document.hidden ? st.stop() : stack[stack.length - 1] === me && seen && st.start());
    document.addEventListener('visibilitychange', vis);
    stack.push(me);
    me.show();
    ro.observe(box);
    io.observe(box);
    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
      const top = stack[stack.length - 1] === me;
      stack.splice(stack.indexOf(me), 1);
      if (!top) return;
      me.hide();
      stack[stack.length - 1]?.show();
    };
  }, []);
  useEffect(() => {
    const st = stage();
    if (st && shot && st.canvas.parentNode === el.current) st.show(shot.room, shot.glyph);
  }, [shot]);
  return (
    <div class={cls ?? 'scene'} ref={el} aria-hidden="true">
      {tips.map((t) => <span class="tipup" key={t.id} style={{ left: `${t.x}px`, top: `${t.y}px` }}>+{serve}</span>)}
    </div>
  );
}
export function Scene({ unit, c, plan, serve }: { unit?: Unit; c?: Company; plan?: boolean; serve?: string }) {
  if (!unit || !c) return null;
  return <Picture k={keyOf(unit, c, plan)} make={() => shotOf(unit, c, plan)} serve={serve} />;
}
/** What it could look like, before a company exists. */
export const Sample = ({ kind, site }: { kind: Industry; site: string }) => <Picture k={kind} make={() => sampleOf(kind, site)} />;
