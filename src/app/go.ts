/** Where a tap leads. */
import { sfx } from '../audio/sound';
import { SITE } from '../city/grid';
import { yours } from '../sim/own';
import type { Game } from '../sim/types';
import { city } from './city';
import { tenant } from './play';
import { layers, now, room, sheet, top } from './state';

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
export const myAirline = (g: Game) => {
  for (const id of g.order) {
    const c = g.cos[id];
    if (c && !c.dead && c.sector === 'airline' && c.units.length && yours(g, id)) return c.units[0].id;
  }
  return null;
};
/** Links in letters and reports, such as `unit:u12`. */
export function follow(go: string) {
  const [k, id] = go.split(':');
  const f = { mail: () => room('letter', id), unit: () => room('place', id), hq: () => room('hq', id), lab: () => room('hq', id, 'lab'), money: () => room('hq', id, 'money'), career: () => room('career'), co: () => room('company', id), market: () => room('market') }[k];
  f?.();
}
