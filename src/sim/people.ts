/** Hiring, moods and learning. */
import { FIRST, LAST, ROLES, TRAIT_IDS, TRAITS } from './data/people';
import { floor } from './eval';
import { chance, clamp, gauss, pick, ri, rnd } from './rng';
import { uid } from './core';
import { yours } from './own';
import type { Company, Game, Person, Role, Skills, Unit } from './types';

export const FIELDS: (keyof Skills)[] = ['people', 'product', 'promo', 'numbers'];
export const FIELD_NAMES: Record<keyof Skills, string> = { people: 'People', product: 'Product', promo: 'Promotion', numbers: 'Numbers' };
export const overall = (s: Skills) => (s.people + s.product + s.promo + s.numbers) / 4;
const tenth = (n: number) => Math.round(n * 10) / 10;

export function fullName(g: Game): string {
  return `${pick(g, FIRST)} ${pick(g, LAST)}`;
}
const BASE: Record<Role, number> = { manager: 940, coo: 3300, cfo: 3400, cmo: 3000, cpo: 3000, cdo: 3300, ceo: 7800 };
/** What a person with these skills can ask for elsewhere, per week. */
export function fairPay(role: Role, s: Skills, size = 1): number {
  const main = ROLES[role].main;
  const q = role === 'ceo' ? overall(s) : s[main] * 0.5 + overall(s) * 0.5;
  return Math.round((BASE[role] * (0.42 + 0.115 * q) * size) / 10) * 10;
}
export function makePerson(g: Game, role: Role, q: number): Person {
  const s = {} as Skills;
  const main = ROLES[role].main;
  for (const f of FIELDS) s[f] = tenth(clamp(q + gauss(g) * 1.5 + (f === main ? 1 : -0.2), 1, 9.8));
  const p: Person = { id: uid(g, 'e'), name: fullName(g), face: ri(g, 0, 1e6), role, sk: s, pay: 0, trait: pick(g, TRAIT_IDS), mood: 0.7, since: -1, seen: false, warn: 0 };
  p.pay = Math.round((fairPay(role, s) * (0.92 + rnd(g) * 0.18)) / 10) * 10;
  return p;
}
export const EXEC: Role[] = ['coo', 'cfo', 'cmo', 'cpo', 'cdo'];
/** New applicants arrive on a schedule, never by opening the list again. */
export function refreshPools(g: Game, force = false) {
  const best = g.order.reduce((t, id) => {
    const c = g.cos[id];
    return c && !c.dead && !c.ai && yours(g, id) ? Math.max(t, floor(c, 'people') * 0.7) : t;
  }, 0);
  if (force || g.week - g.poolWeek >= 2) {
    g.poolWeek = g.week;
    g.pool = Array.from({ length: 6 }, (_, i) => makePerson(g, 'manager', 3.1 + i * 0.35 + best + rnd(g) * 1.6));
  }
  if (force || g.week % 4 === 0) {
    const ex = g.order.reduce((t, id) => (g.cos[id] && !g.cos[id].dead && !g.cos[id].ai && yours(g, id) ? Math.max(t, floor(g.cos[id], 'exec')) : t), 0);
    const roles: Role[] = [...EXEC, 'ceo', pick(g, EXEC)];
    g.heads = roles.map((r) => makePerson(g, r, 4 + ex * 0.8 + rnd(g) * 2));
  }
}

/** Why somebody is happy or not, strongest reason first. */
export function moodParts(c: Company, p: Person, u: Unit | null, loyal: boolean): { label: string; v: number }[] {
  const fair = fairPay(p.role, p.sk);
  const out: { label: string; v: number }[] = [];
  const d = p.pay / fair - 1;
  out.push({ label: d < 0 ? 'Could earn more elsewhere' : 'Paid well', v: clamp(d * 1.7, -0.7, 0.3) });
  out.push({ label: TRAITS[p.trait].name, v: TRAITS[p.trait].stay * 0.6 });
  if (u) {
    if (u.red > 3) out.push({ label: 'The place loses money', v: -Math.min(0.3, u.red * 0.02) });
    if (u.staff.morale < 0.4) out.push({ label: 'The team is unhappy', v: (u.staff.morale - 0.4) * 0.6 });
    if (u.kind !== 'airline' && u.kind !== 'hotel' && (u.last?.util ?? 0) > 1.2) out.push({ label: 'Too much work, too few hands', v: -0.14 });
    if (u.auto) out.push({ label: 'Free to decide', v: 0.07 });
  }
  if (floor(c, 'people') >= 1) out.push({ label: 'Good people department', v: 0.05 * floor(c, 'people') });
  if (loyal) out.push({ label: 'Likes working for you', v: 0.15 });
  return out.sort((a, b) => a.v - b.v);
}
/** One week in somebody's working life. Returns what happened, if anything. */
export function personWeek(g: Game, c: Company, p: Person, u: Unit | null): 'warn' | 'quit' | null {
  const mine = !c.ai && yours(g, c.id);
  const parts = moodParts(c, p, u, mine && g.you.perks.includes('loyal'));
  const aim = clamp(0.62 + parts.reduce((s, x) => s + x.v, 0), 0, 1);
  p.mood += (aim - p.mood) * 0.12;
  // practice makes better
  const f = pick(g, FIELDS);
  const speed = (floor(c, 'people') >= 2 ? 0.075 : 0.045) * (p.trait === 'hungry' ? 1.6 : 1);
  if (p.sk[f] < 9.9) p.sk[f] = Math.min(10, p.sk[f] + speed * (1.15 - p.sk[f] / 11));
  if (p.warn > 0) {
    if (p.mood > 0.42) {
      p.warn = 0;
      p.why = undefined;
      return null;
    }
    p.warn--;
    return p.warn === 0 ? 'quit' : null;
  }
  if (p.mood < 0.32 && chance(g, 0.35)) {
    p.warn = 5;
    p.why = parts[0]?.label ?? 'Wants something new';
    return 'warn';
  }
  return null;
}
/** Guess of a skill before the interview. */
export function guess(p: Person, f: keyof Skills): [number, number] {
  const k = ((p.face >> (FIELDS.indexOf(f) * 3)) & 7) / 7;
  const lo = clamp(Math.floor(p.sk[f] - 0.6 - k * 1.8), 1, 9);
  return [lo, clamp(Math.ceil(lo + 3), lo + 1, 10)];
}
