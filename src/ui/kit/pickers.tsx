/** Choices that appear both while planning a location and while running it. */
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Glyph } from '../../data/glyphs';
import { AREAS, SITE } from '../../city/grid';
import { LEVEL_NAMES } from '../../sim/core';
import { AMENITIES, CARS, PRODUCTS, STARS, STYLES } from '../../sim/data/offers';
import { styleFor } from '../../sim/delegate';
import { amenSlots, has, inSeason, menuSlots } from '../../sim/eval';
import { cents, money } from '../../sim/say';
import type { Company } from '../../sim/types';
import { sfx } from '../../audio/sound';
import { buzz } from '../../app/haptics';
import { cx, Icon, type Kids, Seg } from './base';

/** A row of cards that can be pushed sideways. It opens with the chosen one in the middle. */
export function Shelf({ children, label }: { children: Kids; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = el.current;
    const on = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (row && on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }, []);
  return <div ref={el} class="shelf" role="radiogroup" aria-label={label}>{children}</div>;
}
const FANS = ['office workers', 'visitors', 'neighbours', 'students'];
export function StylePick({ v, site, onPick }: { v: string; site: string; onPick: (id: string) => void }) {
  const best = styleFor(site);
  return (
    <Shelf label="Style">
      {STYLES.map((s) => {
        const top = s.fit.indexOf(Math.max(...s.fit));
        return (
          <button type="button" role="radio" key={s.id} aria-checked={s.id === v} class="card" onClick={() => { if (s.id === v) return; sfx('tab'); buzz('tap'); onPick(s.id); }}>
            <span class="art" style={{ backgroundColor: `var(--style-${s.id})`, backgroundImage: `url(./art/style-${s.id}.webp)` }} />
            <b>{s.name}</b>
            <span class="t12 dim">For {FANS[top]}</span>
            {s.id === best && <span class="chip good">Fits the area</span>}
          </button>
        );
      })}
    </Shelf>
  );
}
const LEVEL_NOTES = ['', 'Plywood, one lamp and good intentions.', 'Proper chairs and warm light.', 'Somebody with a scarf chose the tiles.', 'Stone counter, oak floor, no wobbly tables.', 'People take photos of the ceiling.'];
export function LevelPick({ v, min = 1, price, onPick }: { v: number; min?: number; price: (l: number) => number; onPick: (l: number) => void }) {
  return (
    <div class="stack">
      <Seg accent label="Interior" v={v} onPick={onPick} items={[1, 2, 3, 4, 5].filter((l) => l >= min).map((l) => ({ id: l, name: LEVEL_NAMES[l] }))} />
      <p class="row between t13 dim"><span>{LEVEL_NOTES[v]}</span><b class="num">{money(price(v))}</b></p>
    </div>
  );
}

export function MenuPick({ menu, c, site, price, week, onToggle }: { menu: string[]; c: Company; site: string; price: number; /** today, for a place that runs. A plan counts on the whole year. */ week?: number; onToggle: (id: string) => void }) {
  const a = AREAS[SITE[site].area];
  const mix = [a.office, a.tourist, a.resident * 0.8, a.student * 0.7];
  const sum = mix.reduce((x, y) => x + y, 0);
  const slots = menuSlots(SITE[site].size);
  const list = PRODUCTS.filter((p) => !p.lab || has(c, p.lab));
  const now = (p: (typeof PRODUCTS)[number]) => (week == null ? 1 : inSeason(p, week));
  const pull = (p: (typeof PRODUCTS)[number]) => (now(p) * p.pop.reduce((t, x, i) => t + x * mix[i], 0)) / sum;
  return (
    <div class="stack">
      <div class="row between t13 dim"><span>{menu.length} of {slots} places on the counter</span><span class="pips wide">{Array.from({ length: slots }, (_, i) => <i key={i} class={i < menu.length ? 'on' : ''} />)}</span></div>
      <div class="picks">
        {list.map((p) => {
          const on = menu.includes(p.id);
          const hot = pull(p) > (p.kind === 'drink' ? 0.6 : 0.2);
          return (
            <button type="button" key={p.id} role="switch" aria-checked={on} class="item" onClick={() => onToggle(p.id)}>
              <span class="tick">{on && <Icon n="check" s={14} />}</span>
              <span class="grow">
                <b>{p.name}</b>
                <span class="t12 dim" style={{ display: 'block' }}>Earns {cents(p.price * price - p.cost)} each</span>
                <span class="row" style={{ gap: '4px', marginTop: '4px' }}>
                  {hot && <span class="chip good">Wanted here</span>}
                  {now(p) < 0.78 && <span class="chip">Out of season</span>}
                  {p.load > 1.5 && <span class="chip warn">Slow</span>}
                  {p.kind === 'shop' && <span class="chip">No work</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function StarPick({ v, min = 2, onPick, price }: { v: number; min?: number; onPick: (s: number) => void; price?: (s: number) => string }) {
  return (
    <div class="stack">
      <Seg accent label="Class" v={v} onPick={onPick} items={[2, 3, 4, 5].filter((s) => s >= min).map((s) => ({ id: s, label: `${s} stars, ${STARS[s].name}`, name: <span class="row" style={{ justifyContent: 'center', gap: '3px' }}>{s}<Icon n="star" s={14} /></span> }))} />
      <p class="row between t13 dim"><span><b style={{ color: 'var(--text)' }}>{STARS[v].name}.</b> {STARS[v].note}</span>{price && <b class="num" style={{ whiteSpace: 'nowrap' }}>{price(v)}</b>}</p>
    </div>
  );
}
export function AmenPick({ amen, star, rooms, c, onToggle, owned = [] }: { amen: string[]; star: number; rooms: number; c: Company; onToggle: (id: string) => void; owned?: string[] }) {
  const slots = amenSlots(rooms);
  const list = AMENITIES.filter((a) => !a.lab || has(c, a.lab));
  return (
    <div class="stack">
      <div class="row between t13 dim"><span>{amen.length} of {slots} spaces in the building used</span><span class="pips wide">{Array.from({ length: slots }, (_, i) => <i key={i} class={i < amen.length ? 'on' : ''} />)}</span></div>
      <div class="list">
        {list.map((a) => {
          const on = amen.includes(a.id);
          const no = a.star > star;
          return (
            <button type="button" key={a.id} role="switch" aria-checked={on} class={cx('li', no && 'off')} disabled={no && !on} onClick={() => onToggle(a.id)}>
              <Icon n={a.icon as Glyph} s={26} class={on ? 'gold' : 'dim3'} />
              <span class="grow">
                <b>{a.name}</b>
                <span class="t13 dim" style={{ display: 'block' }}>{no ? `From ${a.star} stars` : a.note}</span>
              </span>
              <span class="right">
                {on && owned.includes(a.id) ? <span class="chip good"><Icon n="check" s={12} />Open</span> : <b class="num">{money(a.cost)}</b>}
                <span class="t12 dim3" style={{ display: 'block' }}>{money(a.run)} a week</span>
              </span>
              {!(on && owned.includes(a.id)) && <span class={cx('tick', on && 'on')}>{on && <Icon n="check" s={14} />}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
export const carsFor = (c: Company) => CARS.filter((m) => !m.lab || has(c, m.lab));
