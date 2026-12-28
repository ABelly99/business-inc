/** A very good hand: turns every knob of a place, one after another and together with the team, until nothing brings more. */
import { SITE } from '../src/city/grid';
import { dials } from '../src/sim/auto';
import { quote } from '../src/sim/core';
import { AMENITIES, CARS, STARS, STYLES } from '../src/sim/data/offers';
import { amenSlots, around, carsOf, cloneUnit, has, hotelNeed, settled } from '../src/sim/eval';
import type { Company, Game, Unit } from '../src/sim/types';

type Turn = (u: Unit) => void;
const set = <K extends Unit['kind']>(kind: K, f: (c: Extract<Unit, { kind: K }>['cfg']) => void): Turn => (u) => {
  if (u.kind === kind) f(u.cfg as never);
};
/** Everything that costs building money. */
function works(c: Company, u: Unit): Turn[] {
  if (u.kind === 'coffee') return [...STYLES.map((s) => set('coffee', (x) => { x.style = s.id; })), ...[1, 2, 3, 4, 5].map((l) => set('coffee', (x) => { x.level = l; })), ...[1, 2, 3, 4].map((l) => set('coffee', (x) => { x.equip = l; }))];
  if (u.kind === 'hotel') {
    const open = AMENITIES.filter((a) => !a.lab || has(c, a.lab));
    return [
      ...[2, 3, 4, 5].map((l): Turn => (x) => {
        if (x.kind !== 'hotel') return;
        const team = x.staff.n / hotelNeed(c, x);
        x.cfg.rate = Math.round((x.cfg.rate * STARS[l].ref) / STARS[x.cfg.star].ref);
        x.cfg.star = l;
        x.cfg.amen = x.cfg.amen.filter((id) => (open.find((a) => a.id === id)?.star ?? 9) <= l);
        x.staff.n = Math.max(1, Math.round(team * hotelNeed(c, x)));
      }),
      ...open.map((a) => set('hotel', (x) => {
        if (x.amen.includes(a.id)) x.amen = x.amen.filter((id) => id !== a.id);
        else if (a.star <= x.star && x.amen.length < amenSlots(x.rooms)) x.amen = [...x.amen, a.id];
      })),
      ...open.flatMap((a) => u.cfg.amen.map((old) => set('hotel', (x) => {
        if (a.star <= x.star && !x.amen.includes(a.id)) x.amen = x.amen.map((id) => (id === old ? a.id : id));
      }))),
    ];
  }
  if (u.kind !== 'taxi') return [];
  const max = SITE[u.site].size;
  const own = CARS.filter((m) => !m.lab || has(c, m.lab));
  return [
    ...own.map((m) => set('taxi', (x) => { x.fleet = { [m.id]: Object.values(x.fleet).reduce((p, q) => p + q, 0) }; })),
    ...own.flatMap((m) => [-3, -1, 1, 2, 4].map((n) => set('taxi', (x) => {
      const fleet = { ...x.fleet, [m.id]: Math.max(0, (x.fleet[m.id] ?? 0) + n) };
      const all = Object.values(fleet).reduce((p, q) => p + q, 0);
      if (all > 0 && all <= max) x.fleet = Object.fromEntries(Object.entries(fleet).filter(([, k]) => k > 0));
    }))),
  ];
}
/** The best plan for an address: what it earns in some years, less what it costs to build. `cap` = most money to spend, `rule` = what has to stay as it is. */
export function bestHand(g: Game, c: Company, u0: Unit, years = 3, cap = Number.POSITIVE_INFINITY, rounds = 14, rule: (u: Unit) => boolean = () => true) {
  let u = cloneUnit(u0);
  const cost = (x: Unit) => quote(null, x.site, x.kind, x.cfg, g.eco.permit).total;
  const worth = (x: Unit) => {
    const k = cost(x);
    return k > cap ? -1e12 : settled(g, c, x, 6, around(g, c, x)).profit * 52 * years - k;
  };
  let best = worth(u);
  for (let r = 0; r < rounds; r++) {
    const hands = u.kind === 'coffee' ? [0, -1, 1, 2] : [0, -1, 1, Math.max(2, Math.round(u.staff.n * 0.1)), -Math.max(2, Math.round(u.staff.n * 0.1))];
    const turns = [...dials(c, u, r > 8).flatMap((d) => d.tries), ...works(c, u)];
    let win: Unit | undefined;
    for (const turn of turns) {
      const x = cloneUnit(u);
      turn(x);
      if (!rule(x)) continue;
      const n = x.staff.n;
      for (const h of hands) {
        x.staff.n = Math.max(1, n + h);
        const v = worth(x);
        if (v > best + 200) [best, win] = [v, cloneUnit(x)];
      }
    }
    if (!win) {
      if (r > 8) break;
      r = 8;
      continue;
    }
    u = win;
  }
  return { u, best, cost: cost(u), profit: settled(g, c, u, 8, around(g, c, u)).profit, cars: u.kind === 'taxi' ? carsOf(u) : 0 };
}
