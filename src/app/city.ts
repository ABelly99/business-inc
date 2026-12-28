/** Shows the state of the game on the living city. */
import { inkOn } from '../city/atlas';
import type { UnitLook } from '../city/units';
import type { CityView, Pin, WorldLook } from '../city/view';
import { SITES } from '../city/grid';
import { GLYPHS } from '../data/glyphs';
import { hints } from '../sim/advice';
import { carsOf } from '../sim/eval';
import { live, yours } from '../sim/own';
import { letNow } from '../sim/streets';
import type { Company, Game, Industry, Unit } from '../sim/types';

export let city: CityView | null = null;
export const setCity = (v: CityView | null) => {
  city = v;
};
/** Layers of the map that the player can switch on. */
export type Lens = 'all' | 'marked' | 'mine' | 'free' | 'rivals' | 'coffee' | 'hotel' | 'taxi' | 'office';
const FREE: Record<string, string> = { shop: 'lease', lot: 'lot', garage: 'garage', office: 'office' };
const KIND_OF: Record<string, Lens> = { shop: 'coffee', lot: 'hotel', garage: 'taxi', office: 'office' };

const levelOf = (u: Unit) => (u.kind === 'coffee' ? u.cfg.level : u.kind === 'hotel' ? u.cfg.star : u.kind === 'taxi' ? Math.min(5, 1 + Math.floor(carsOf(u) / 14)) : 3);
/** Needs the owner: loses money, or something is badly wrong. */
export function troubled(g: Game, c: Company, u: Unit): boolean {
  if (u.build > 0 || !u.last || c.ceo) return false;
  if (u.red >= 3) return true;
  if (u.mgr && u.auto) return false;
  return hints(g, c, u).some((h) => h.tone === 'bad' && h.w > 3.05);
}
const asks = (g: Game, u: Unit) => g.inbox.some((m) => m.opts && !m.done && m.d?.u === u.id);
export function lookOf(g: Game): WorldLook {
  const pins: Pin[] = [];
  const units: UnitLook[] = [];
  const at = new Map<string, { c: Company; u?: Unit }>();
  const cos = live(g).filter((c) => c.units.length || c.hq.site);
  for (const c of cos) {
    for (const u of c.units) at.set(u.site, { c, u });
    if (c.hq.site) at.set(c.hq.site, { c });
  }
  const own = (c: Company) => yours(g, c.id);
  const brands = [...cos].sort((a, b) => Number(own(b)) - Number(own(a)) || b.units.length - a.units.length).slice(0, 24);
  const shown = new Set(brands.map((b) => b.id));
  for (const c of brands) {
    const ink = inkOn(c.color) === '#ffffff' ? 0xffffff : 0x23252a;
    for (const u of c.units) {
      if (u.kind === 'airline') continue;
      const p = u.build > 0 ? Math.max(0.12, 1 - u.build / Math.max(1, u.buildTotal)) : 1;
      units.push({ site: u.site, industry: u.kind as Industry, color: c.color, ink, logo: c.id as unknown as number, level: levelOf(u), size: u.kind === 'hotel' ? u.cfg.rooms : 1, progress: p, mine: own(c) });
    }
    if (c.hq.site) units.push({ site: c.hq.site, industry: 'hq', color: c.color, ink, logo: c.id as unknown as number, level: 3, size: 1, progress: 1, mine: own(c) });
  }
  const mineN = cos.reduce((t, c) => t + (own(c) ? c.units.length : 0), 0);
  for (const s of SITES) {
    const x = at.get(s.id);
    if (s.kind === 'airport') {
      const a = brands.find((c) => c.sector === 'airline' && c.units.length && own(c));
      const u = a?.units[0];
      if (a && u) pins.push({ site: s.id, icon: '', brand: a.id, rank: 2, mine: true, badge: asks(g, u) ? 'event' : u.build > 0 ? 'build' : troubled(g, a, u) ? 'alert' : undefined });
      else pins.push({ site: s.id, icon: 'airport', rank: 1 });
      continue;
    }
    if (x && shown.has(x.c.id)) {
      const m = own(x.c);
      const u = x.u;
      const badge = !u || !m ? undefined : asks(g, u) ? 'event' : u.build > 0 ? 'build' : troubled(g, x.c, u) ? 'alert' : undefined;
      pins.push({ site: s.id, icon: '', brand: x.c.id, rank: m ? 2 : 1, mine: m, badge });
    } else if (letNow(g, s.id)) continue;
    else if (FREE[s.kind]) {
      const star = mineN < 3 && (g.flags[`mark_${s.id}`] ?? 0) > 0;
      const deal = (g.flags[`deal_${s.id}`] ?? -1) >= g.week;
      pins.push({ site: s.id, icon: FREE[s.kind], rank: star || deal ? 2 : 0, badge: star ? 'star' : deal ? 'good' : undefined });
    } else if (s.kind === 'bank') pins.push({ site: s.id, icon: 'bank', rank: 1 });
    else if (s.kind === 'exchange') pins.push({ site: s.id, icon: 'exchange', rank: 1 });
    else if (s.kind === 'ibank') pins.push({ site: s.id, icon: 'ibank', rank: 1 });
    else if (s.kind === 'home') {
      if (s.id === g.you.home) pins.push({ site: s.id, icon: 'home', rank: 2, mine: true });
      else if (g.you.homes.includes(s.id)) pins.push({ site: s.id, icon: 'home', rank: 0, mine: true });
      else pins.push({ site: s.id, icon: 'homesale', rank: 0 });
    }
  }
  // how many of the yellow cabs carry your name
  let ours = 0;
  let all = 0;
  let best: Company | null = null;
  for (const c of cos) for (const u of c.units) if (u.kind === 'taxi' && u.build <= 0) {
    const n = carsOf(u);
    all += n;
    if (own(c)) {
      ours += n;
      best ??= c;
    }
  }
  const air = cos.filter((c) => c.sector === 'airline' && c.units.some((u) => u.build <= 0)).sort((a, b) => Number(own(b)) - Number(own(a)));
  const gates: WorldLook['gates'] = [];
  for (let i = 0; i < 8 && air.length; i++) {
    const c = air[i % air.length];
    const u = c.units[0];
    const n = u?.kind === 'airline' ? u.cfg.planes.length : 0;
    if (Math.floor(i / air.length) < n) gates[i] = { color: c.color, accent: inkOn(c.color) === '#ffffff' ? 0xffffff : 0x23252a };
  }
  const top = cos.filter(own).sort((a, b) => b.units.length - a.units.length)[0];
  const paint = top?.color ?? 0xb5432f;
  return {
    gifts: g.projects, owner: { color: paint, ink: inkOn(paint) === '#ffffff' ? 0xffffff : 0x23252a, name: `${g.you.name.trim().toUpperCase()} ARENA` },
    brands: brands.map((c) => ({ id: c.id, color: c.color, glyph: c.glyph in GLYPHS ? c.glyph : 'star' })), units, pins,
    cabs: { share: all ? Math.min(0.75, (ours / all) * 1.2) : 0, color: best?.color ?? 0xf4c20d, accent: 0xffffff }, gates, week: g.week, weather: g.weather,
  };
}
export function lens(l: Lens) {
  if (!city) return;
  const kind = new Map(SITES.map((s) => [s.id, s.kind as string]));
  city.setFilter(
    l === 'all' ? null
    : l === 'marked' ? (p) => p.badge === 'star' || !!p.mine
    : l === 'mine' ? (p) => !!p.mine
    : l === 'free' ? (p) => Object.values(FREE).includes(p.icon)
    : l === 'rivals' ? (p) => !!p.brand && !p.mine
    : (p) => KIND_OF[kind.get(p.site) ?? ''] === l,
  );
  if (l !== 'all' && l !== 'mine' && l !== 'marked' && city.cam.zoom < 1.7) city.flyTo(city.cam.x, city.cam.z, 1.75, 0.5);
}
export const refresh = (g: Game) => city?.setWorld(lookOf(g));
