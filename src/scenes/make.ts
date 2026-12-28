/** From game data to a room on the stage. */
import { SITE } from '../city/grid';
import { inkOn } from '../city/atlas';
import type { Glyph } from '../data/glyphs';
import type { Company, Industry, Unit } from '../sim/types';
import { apron } from './apron';
import { cafe, works } from './cafe';
import { garage } from './garage';
import { bank, exchange } from './hall';
import { home } from './home';
import { hotel } from './hotel';
import type { Room } from './kit';
import { office } from './office';

const num = (s: string) => Number.parseInt(s.slice(1), 16);
const seedOf = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) + 1;
};
export interface Shot {
  room: Room;
  glyph: Glyph;
}
/** A text that changes only when the picture has to change. */
export function keyOf(u: Unit, c: Company, plan?: boolean): string {
  const s = u.staff.n;
  const base = [u.site, c.color, c.glyph, plan ? 1 : 0, plan ? 0 : u.build > 0 ? `b${u.build}` : ''];
  const util = u.last ? Math.round(u.last.util * 4) : 0;
  if (u.kind === 'coffee') return [...base, u.cfg.style, u.cfg.level, u.cfg.equip, u.cfg.menu.includes('cake'), u.cfg.menu.includes('sandwich'), u.cfg.hours, Math.round(s / 1.6), util].join();
  if (u.kind === 'hotel') return [...base, u.cfg.star, u.cfg.amen.join('+'), util].join();
  if (u.kind === 'taxi') return [...base, Object.entries(u.cfg.fleet).join('+'), util].join();
  return [...base, u.cfg.planes.map((p) => p.t).join('+'), u.cfg.lounge, util].join();
}
export function shotOf(u: Unit, c: Company, plan?: boolean): Shot {
  const ink = num(inkOn(c.color));
  const seed = seedOf(u.site);
  if (!plan && u.build > 0) return { room: works(u.kind, u.build, u.buildTotal, c.color, ink, seed), glyph: c.glyph };
  const util = plan ? 0.62 : (u.last?.util ?? 0.3);
  if (u.kind === 'coffee')
    return {
      room: cafe({ size: SITE[u.site].size, style: u.cfg.style, level: u.cfg.level - 1, equip: u.cfg.equip - 1, menu: u.cfg.menu, late: u.cfg.hours === 2, staff: u.staff.n, util, brand: c.color, ink, seed }),
      glyph: c.glyph,
    };
  const look = { util, brand: c.color, ink, seed };
  if (u.kind === 'hotel') return { room: hotel({ ...look, star: u.cfg.star, amen: u.cfg.amen, staff: u.staff.n }), glyph: c.glyph };
  if (u.kind === 'taxi') return { room: garage({ ...look, fleet: u.cfg.fleet }), glyph: c.glyph };
  const n: Record<string, number> = {};
  for (const p of u.cfg.planes) n[p.t] = (n[p.t] ?? 0) + 1;
  return { room: apron({ ...look, planes: Object.keys(n).sort((a, b) => n[b] - n[a]), lounge: u.cfg.lounge }), glyph: c.glyph };
}
/** A floor of a head office. */
export function floorShot(c: Company, floor: string, level: number): Shot {
  const boss = Object.keys(c.hq.exec).length;
  return { room: office({ floor, level, kind: c.sector, brand: c.color, ink: num(inkOn(c.color)), seed: seedOf(c.id + floor), boss }), glyph: c.glyph };
}
export const bankShot = (which: 'bank1' | 'bank2', busy: number): Shot => ({ room: bank(seedOf(which), which === 'bank1' ? 0x7d2f3a : 0x33587c, busy), glyph: 'bank' });
export const marketShot = (mood: number): Shot => ({ room: exchange(3, mood), glyph: 'chart-line-up' });
export const dealShot = (): Shot => ({ room: office({ floor: 'ibank', level: 2, kind: 'bank', brand: 0x1f4a3f, ink: 0xe9d29a, seed: 21 }), glyph: 'handshake' });
export const homeShot = (id: string, items: string[], skin: number, hair: number): Shot => ({ room: home({ id, items, skin, hair }), glyph: 'star' });
/** An example with the usual fittings, for a player who does not own such a company yet. */
export function sampleOf(kind: Industry, site: string): Shot {
  const seed = seedOf(site);
  if (kind === 'coffee') return { room: cafe({ size: 900, style: 'corner', level: 2, equip: 1, menu: ['cake'], late: false, staff: 5, util: 0.6, brand: 0xb5432f, ink: 0xffffff, seed }), glyph: 'coffee' };
  if (kind === 'hotel') return { room: hotel({ star: 3, amen: ['breakfast'], util: 0.7, staff: 9, brand: 0x2f6f63, ink: 0xffffff, seed }), glyph: 'bed' };
  if (kind === 'taxi') return { room: garage({ fleet: { used: 3, hybrid: 2 }, util: 0.4, brand: 0xf2c033, ink: 0x2b2b2b, seed }), glyph: 'taxi' };
  return { room: apron({ planes: ['jet'], lounge: 0, util: 0.6, brand: 0x1f4f86, ink: 0xffffff, seed }), glyph: 'airplane' };
}
