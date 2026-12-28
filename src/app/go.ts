/** Where a tap leads. */
import { signal } from '@preact/signals';
import { sfx } from '../audio/sound';
import { SITE } from '../city/grid';
import { creditLeft } from '../sim/bank';
import { yours } from '../sim/own';
import type { Company, Game } from '../sim/types';
import { city, type Lens, lens as setLens, refresh, reveal } from './city';
import { tenant } from './play';
import { layers, now, room, sheet, top, toMap } from './state';

/** Which addresses the map shows. */
export const lens = signal<Lens>('all');
export function pickLens(l: Lens) {
  lens.value = l;
  setLens(l);
  const g = now();
  if (!g) return;
  refresh(g);
  reveal(g);
}
/** Back to the map, showing only one kind of address. */
export function look(l: Lens) {
  toMap();
  pickLens(l);
}

/** A short dive towards the building, then its door opens. */
function dive(site: string, f: () => void) {
  const s = SITE[site];
  if (city && s && !city.reduced) {
    city.flyTo(s.x, s.z, Math.max(city.cam.zoom, 5), 0.42);
    setTimeout(f, 250);
  } else f();
}
export function visit(site: string) {
  const g = now();
  const s = SITE[site];
  if (!g || !s) return;
  const t = top();
  if (t?.k === 'site') {
    if (t.id === site) return;
    layers.value = layers.value.filter((l) => l.key !== t.key);
  }
  sfx('pop');
  if (s.kind === 'bank') return dive(site, () => room('bank', site, site === 'bank2' ? 'private' : 'loans'));
  if (s.kind === 'exchange') return dive(site, () => room('market'));
  if (s.kind === 'ibank') return dive(site, () => room('deals'));
  if (s.kind === 'airport') {
    const a = myAirline(g);
    if (a) return dive(site, () => room('place', a));
  } else if (s.kind === 'home' && g.you.home === site) return dive(site, () => room('home'));
  const x = tenant(g, site);
  if (x && yours(g, x.c.id)) return dive(site, () => (x.u ? room('place', x.u.id) : room('hq', x.c.id)));
  sheet('site', site);
}
/** From a plan that is too dear to the bank: with the right sum, or with every other way to money. */
export function askBank(g: Game, c: Company, short: number) {
  if (creditLeft(g, c) > short) sheet('loan', c.id, `:${Math.ceil((short * 1.05 + 8e3) / 1e3) * 1e3}`);
  else room('bank', undefined, undefined, c.id);
}
export const myAirline = (g: Game) => {
  for (const id of g.order) {
    const c = g.cos[id];
    if (c && !c.dead && c.sector === 'airline' && c.units.length && yours(g, id)) return c.units[0].id;
  }
  return null;
};
/** Links in letters, reports, tips and goals, such as `unit:u12` or `room:home:things`. */
export function follow(go: string) {
  const [k, id, tab] = go.split(':');
  const f = {
    mail: () => room('letter', id), site: () => { toMap(); visit(id); }, unit: () => room('place', id, tab), hq: () => room('hq', id, tab), lab: () => room('hq', id, 'lab'), money: () => room('hq', id, 'money'),
    career: () => room('career'), co: () => room('company', id), market: () => room('market'), room: () => room(id, undefined, tab), lens: () => look(id as Lens),
    hire: () => sheet('hire', id), found: () => sheet('found', id || undefined), loan: () => room('bank', undefined, undefined, id), ipo: () => sheet('ipo', id),
  }[k];
  f?.();
}
