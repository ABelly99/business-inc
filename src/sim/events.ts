/** Things that happen: which letters arrive in a week, who answers them, and what becomes of those that nobody answered. */
import { coOf, find, friendWrites, type Letter, LETTERS, units } from './letters';
import { overall } from './people';
import { byWeight, chance, rnd } from './rng';
import { mail } from './say';
import type { Game, Msg, Person } from './types';

export const LETTER: Record<string, Letter> = Object.fromEntries(LETTERS.map((e) => [e.id, e]));
/** how often a letter has been sent in this career */
const sent = (g: Game, id: string) => g.flags[`n_${id}`] ?? 0;

/** Maybe send a letter this week. What has not been seen yet, or not for long, is more likely to come. */
export function eventWeek(g: Game) {
  const busy = g.inbox.filter((m) => m.opts && !m.done).length;
  if (busy >= 4 || g.week < 4) return;
  const n = units(g, undefined, 1).length;
  if (!n) return;
  if (!chance(g, 0.3 + Math.min(0.32, n * 0.03))) return;
  const can = LETTERS.filter((e) => e.w > 0 && (g.flags[`ev_${e.id}`] ?? -999) + e.rest <= g.week);
  for (let k = 0; k < 6 && can.length; k++) {
    const e = byWeight(rnd(g), can, (q) => q.w / (1 + 0.6 * sent(g, q.id)));
    can.splice(can.indexOf(e), 1);
    if (send(g, e)) return;
  }
}
/** Write a letter and put it on the desk of whoever decides such things. Returns null if it makes no sense now. */
export function send(g: Game, e: Letter): Msg | null {
  const v = sent(g, e.id);
  const made = e.make(g, v);
  if (!made) return null;
  g.flags[`ev_${e.id}`] = g.week;
  g.flags[`n_${e.id}`] = v + 1;
  const d = { ...made.d, v };
  const by = made.opts ? decider(g, e, d) : null;
  const m = mail(g, { ...made, d, ev: e.id, due: made.opts ? g.week + 2 : undefined });
  if (by) settle(g, e, m, by);
  return m;
}
/** Everyday letters stay with the manager of the place, company letters with a hired chief executive. */
function decider(g: Game, e: Letter, d: NonNullable<Msg['d']>): Person | null {
  const x = find(g, d);
  const c = x?.c ?? coOf(g, d);
  if (!c || c.ext) return null;
  if (e.mgr !== undefined && x?.u.mgr && chance(g, 0.3 + 0.07 * overall(x.u.mgr.sk))) return x.u.mgr;
  return (e.mgr ?? e.ceo) !== undefined && c.ceo && chance(g, 0.5 + 0.05 * overall(c.ceo.sk)) ? c.ceo : null;
}
function settle(g: Game, e: Letter, m: Msg, p: Person) {
  const n = m.opts?.length ?? 1;
  const wise = e.mgr ?? e.ceo ?? 0;
  const i = chance(g, 0.5 + 0.05 * overall(p.sk)) ? wise : (wise + 1) % n;
  m.by = p.name;
  m.done = `${m.opts?.[i]?.label}. ${e.pick?.(g, m.d ?? {}, i, m) ?? ''}`;
  m.read = true;
}
/** Answer a letter. */
export function answer(g: Game, id: string, i: number): string | null {
  const m = g.inbox.find((x) => x.id === id);
  if (!m || m.done || !m.ev) return null;
  const e = LETTER[m.ev];
  const said = e?.pick ? e.pick(g, m.d ?? {}, i, m) : 'Done.';
  m.done = said;
  m.read = true;
  g.flags.answered = (g.flags.answered ?? 0) + 1;
  return said;
}
/** Letters that nobody answered decide themselves. */
export function overdue(g: Game) {
  for (const m of g.inbox) {
    if (m.opts && !m.done && m.ev && LETTER[m.ev] && (m.due ?? 1e9) < g.week) {
      answer(g, m.id, LETTER[m.ev].def ?? m.opts.length - 1);
      g.flags.answered--;
      m.read = false;
    }
  }
  friendWrites(g);
}
