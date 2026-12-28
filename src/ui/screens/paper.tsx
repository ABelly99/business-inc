/** The Empire Ledger: the city writes about you. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { city } from '../../app/city';
import { back, useGame } from '../../app/state';
import { sfx } from '../../audio/sound';
import { SECTOR_NAMES } from '../../sim/data/world';
import { dateOf, pct } from '../../sim/say';
import type { Game, Headline } from '../../sim/types';
import { cx, Empty, Icon } from '../kit/base';
import { Room } from '../kit/shell';

const siteOf = (g: Game, h: Headline): string | null => {
  const c = h.co ? g.cos[h.co] : null;
  if (!c) return null;
  if (c.sector === 'airline') return 'jfk';
  if (c.hq.site && c.units.length > 4) return c.hq.site;
  const u = [...c.units].sort((a, b) => b.opened - a.opened)[0];
  return u?.site ?? c.hq.site;
};
/** Turns a colour picture into black dots on newsprint. */
function print(src: HTMLCanvasElement) {
  const x = src.getContext('2d');
  if (!x) return;
  const { width: w, height: h } = src;
  const d = x.getImageData(0, 0, w, h);
  const p = d.data;
  const f = Math.PI / 3.1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4;
    const l = (p[k] * 0.3 + p[k + 1] * 0.59 + p[k + 2] * 0.11) / 255;
    const v = Math.min(1, Math.max(0, (l - 0.1) * 1.28));
    const dot = (Math.sin((i + j) * f * Math.SQRT1_2) * Math.sin((i - j) * f * Math.SQRT1_2) + 1) / 2;
    const ink = Math.min(1, Math.max(0, (dot * 0.86 + 0.07 - v) * 5 + 0.5));
    p[k] = 243 - ink * 205;
    p[k + 1] = 236 - ink * 203;
    p[k + 2] = 220 - ink * 190;
  }
  x.putImageData(d, 0, 0);
}
function Photo({ site, text }: { site: string | null; text: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const pic = city?.photo(site, 660, 380);
    if (!pic || !el.current) return;
    print(pic);
    el.current.replaceChildren(pic);
  }, [site]);
  return (
    <figure>
      <div class="pic" ref={el} />
      <figcaption>{text}</figcaption>
    </figure>
  );
}
const SEC: Record<Headline['sec'], string> = { top: 'Front page', business: 'Business', market: 'Exchange', city: 'City', people: 'People' };
/** One issue. */
export function Paper({ n }: { n: number }) {
  const g = useGame();
  const p = g.papers[n];
  if (!p) return null;
  const [lead, ...rest] = p.items;
  const d = dateOf(p.w);
  const site = siteOf(g, lead);
  const day = ['clear', 'cloud'].includes(g.weather) ? 'Dry' : g.weather === 'rain' ? 'Rain' : 'Snow';
  return (
    <article class="paper">
      <header>
        <div class="ears"><span>{day} today</span><span>One dollar fifty</span></div>
        <h1>The Empire Ledger</h1>
        <div class="ears line"><span>New York</span><span>{d.long}</span><span>No. {(p.w + 5210).toLocaleString('en-US')}</span></div>
      </header>
      <h2 class={cx(lead.big && 'big')}>{lead.t}</h2>
      <Photo site={site} text={site === 'jfk' ? 'On the apron at JFK. Photo: Ledger' : lead.co && g.cos[lead.co] ? `${g.cos[lead.co].name}, seen from the opposite roof. Photo: Ledger` : 'Midtown on Tuesday. Photo: Ledger'} />
      <p class="lead">{lead.b}</p>
      <div class="cols">
        {rest.map((h) => (
          <section key={h.t}>
            <span class="sec">{SEC[h.sec]}</span>
            <h3>{h.t}</h3>
            <p>{h.b}</p>
          </section>
        ))}
      </div>
      <Quotes g={g} />
    </article>
  );
}
/** Names are set in one narrow column, so long ones lose their last word. */
const short = (n: string) => (n.length > 14 ? n.replace(/^The /, '').split(' ').slice(0, n.replace(/^The /, '').split(' ').slice(0, 2).join(' ').length > 14 ? 1 : 2).join(' ') : n);
function Quotes({ g }: { g: Game }) {
  const l = Object.values(g.cos).filter((c) => !c.dead && c.listed !== null && c.px.length > 2).sort((a, b) => b.price * b.shares - a.price * a.shares).slice(0, 8);
  return (
    <section class="quotes">
      <h3>Closing prices</h3>
      <div>
        {l.map((c) => {
          const m = c.px[c.px.length - 1] / c.px[Math.max(0, c.px.length - 5)] - 1;
          return <span key={c.id}><span>{short(c.name)}</span><span>{c.price.toFixed(2)}</span><span>{m >= 0 ? '+' : ''}{pct(m, 1)}</span></span>;
        })}
      </div>
    </section>
  );
}
export function PapersRoom({ id }: { id?: string }) {
  const g = useGame();
  const [n, set] = useState(id ? Number(id) : g.papers.length - 1);
  const go = (k: number) => {
    sfx('paper');
    set(k);
  };
  if (!g.papers.length) return <Room tone="r-city" title="The Empire Ledger"><Empty icon="newspaper" title="No issue yet">The first one comes at the end of the month.</Empty></Room>;
  return (
    <Room
      tone="r-city" title="The Empire Ledger" sub={SECTOR_NAMES.media}
      foot={
        <div class="row between">
          <button type="button" class="ib" disabled={n < 1} aria-label="Older issue" onClick={() => go(n - 1)}><Icon n="caret-left" s={22} class={n < 1 ? 'dim3' : ''} /></button>
          <b class="t14">{dateOf(g.papers[n].w).long}</b>
          <button type="button" class="ib" disabled={n >= g.papers.length - 1} aria-label="Newer issue" onClick={() => go(n + 1)}><Icon n="caret-right" s={22} class={n >= g.papers.length - 1 ? 'dim3' : ''} /></button>
        </div>
      }
    >
      <div style={{ padding: '10px 12px 24px' }} key={n}><Paper n={n} /></div>
    </Room>
  );
}
export { back };
