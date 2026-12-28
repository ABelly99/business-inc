import { describe, expect, it } from 'vitest';
import { hints } from '../src/sim/advice';
import { AMENITIES } from '../src/sim/data/offers';
import { around, cloneUnit, settled } from '../src/sim/eval';
import { newGame } from '../src/sim/game';
import { live } from '../src/sim/own';
import type { Unit } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';
import { dice } from './helpers';

type Turn = (u: Unit) => void;
const ask = (m: number): Turn => (u) => {
  if (u.kind === 'coffee') u.cfg.price *= m;
  if (u.kind === 'hotel') u.cfg.rate *= m;
  if (u.kind === 'taxi') u.cfg.fare *= m;
};
const hands = (n: number): Turn => (u) => { u.staff.n = Math.max(1, u.staff.n + n); };
const pay = (d: number): Turn => (u) => { u.staff.wage += d; };
const split = (d: number): Turn => (u) => { if (u.kind === 'taxi') u.cfg.split = Math.min(0.6, u.cfg.split + d); };
const cars = (n: number): Turn => (u) => {
  if (u.kind !== 'taxi') return;
  const k = Object.keys(u.cfg.fleet).find((x) => u.cfg.fleet[x] > 0) ?? 'hybrid';
  u.cfg.fleet = { ...u.cfg.fleet, [k]: Math.max(0, (u.cfg.fleet[k] ?? 0) + n) };
};
const better: Turn = (u) => {
  if (u.kind !== 'coffee') return;
  u.cfg.beans = Math.min(2, u.cfg.beans + 1) as 0;
  u.cfg.equip = Math.min(4, u.cfg.equip + 1);
};
const cheaper = [ask(0.95), ask(0.9), ask(0.82)];
const dearer = [ask(1.05), ask(1.1), ask(1.2)];
const amenities = AMENITIES.map((a): Turn => (u) => { if (u.kind === 'hotel') u.cfg.amen = [...new Set([...u.cfg.amen, a.id])]; });
/** What somebody would do who takes the sentence at its word. */
const STEPS: [RegExp, Turn[]][] = [
  [/see the queue/, [hands(1), hands(2)]], [/stands around/, [hands(-1), hands(-2)]], [/too expensive|what exactly they are paying|scares people away/, cheaper], [/ask for more|than you ask|pay a little more/, dearer],
  [/^The coffee is fine/, [better]], [/feel rushed|polite and slow/, [hands(1), hands(3), pay(0.05), pay(0.1)]], [/^Only .* of the rooms/, [...cheaper, ...amenities]], [/more than a bed/, amenities], [/^Too few people for/, [hands(1), hands(3), hands(8)]],
  [/wait too long/, [cars(1), cars(3), ...dearer]], [/drive around empty/, [cars(-1), cars(-2), ...cheaper]], [/do not earn enough/, [split(0.03), split(0.06)]], [/mechanics for/, [hands(1), hands(2)]], [/Better pay or a calmer/, [pay(0.05), pay(0.1), hands(1)]],
];

describe('hints', () => {
  it('point to something that brings more, also with odd settings', () => {
    const g = newGame({ name: 'Pupil', face: 1, start: 'barista', seed: 5 });
    for (let i = 0; i < 30; i++) nextWeek(g);
    const d = dice(12);
    const num = (a: number, b: number) => a + d.r() * (b - a);
    const all = live(g).flatMap((c) => c.units.filter((u) => u.build <= 0 && u.kind !== 'airline').map((u) => ({ c, u })));
    const seen: Record<string, [number, number]> = {};
    for (let i = 0; i < 320; i++) {
      const { c, u } = d.pick(all);
      const x = cloneUnit(u);
      x.mgr = null;
      ask(num(0.8, 1.3))(x);
      x.staff = { ...x.staff, n: Math.max(1, Math.round(x.staff.n * num(0.6, 1.5))), wage: num(0.85, 1.15), morale: num(0.2, 0.9) };
      if (x.kind === 'taxi') {
        x.cfg.split = num(0.34, 0.58);
        cars(Math.round(num(-6, 2)))(x);
      }
      if (x.kind === 'hotel') x.cfg.amen = x.cfg.amen.filter(() => d.yes(0.7));
      if (x.kind === 'coffee') x.cfg.beans = d.pick([0, 1, 2] as const);
      const ar = around(g, c, x);
      const profit = (t: Unit) => settled(g, c, t, 8, ar).profit;
      const e = settled(g, c, x, 8, ar);
      x.r4 = [...e.aim] as Unit['r4'];
      x.last = e;
      const now = profit(x);
      for (const h of hints(g, c, x)) {
        const k = STEPS.findIndex(([r]) => r.test(h.t));
        if (k < 0) continue;
        const id = STEPS[k][0].source;
        const s = seen[id] ?? [0, 0];
        seen[id] = s;
        s[0]++;
        if (STEPS[k][1].some((turn) => { const t = cloneUnit(x); turn(t); return profit(t) > now; })) s[1]++;
      }
    }
    // enough of them came up, and following them pays
    expect(Object.keys(seen).length).toBeGreaterThan(9);
    for (const [k, [n, good]] of Object.entries(seen)) expect(good / n, `${k}: ${good} of ${n}`).toBeGreaterThan(0.92);
  });
});
