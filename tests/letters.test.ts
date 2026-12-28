import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SITE, SITES } from '../src/city/grid';
import { found, openLocation, rentFor } from '../src/sim/actions';
import { draft, freeSites } from '../src/sim/delegate';
import { answer, eventWeek, LETTER, send } from '../src/sim/events';
import { newGame } from '../src/sim/game';
import { friendWrites, LETTERS } from '../src/sim/letters';
import { MARKET, mine, YOU } from '../src/sim/own';
import { makePerson, overall } from '../src/sim/people';
import { waiting } from '../src/sim/say';
import type { Company, Game, Msg } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';
import { sample } from '../tools/sample';
import { audit } from './helpers';

const DRAWN = LETTERS.filter((e) => e.w > 0);
const words = (m: Msg) => [m.from, m.role, m.title, m.body, ...(m.opts ?? []).flatMap((o) => [o.label, o.hint ?? 'ok'])];
/** What a sentence must never contain: broken values, holes, and the traces of careless editing. */
const broken = (t: string) => !t.trim() || /undefined|NaN|Infinity|null|\[object|\$\{| {2}|^\s|\s$|\s[.,;:!?]|\.\.(?!\.)|“[^”]*$|\$-/.test(t);

describe('every letter', () => {
  let base: Game;
  beforeAll(() => {
    base = sample();
    base.you.cash = 40e6;
    base.eco.beans = 1;
    base.weather = 'rain';
    const own = mine(base);
    const office = SITES.find((s) => s.kind === 'office')!.id;
    for (const c of own) {
      c.ceo = null;
      if (!c.hq.site) c.hq.site = office;
      for (const u of c.units) {
        u.mgr = null;
        u.build = 0;
        u.cond = 0.8;
        u.staff.morale = 0.5;
      }
    }
    // a listed company with a greedy head and not enough votes
    const a = own.find((c) => c.sector === 'coffee')!;
    a.listed = base.week;
    a.salary = 1e6;
    a.holders = { [YOU]: a.shares * 0.55, [MARKET]: a.shares * 0.45 };
    // drivers wait, and there is room for three more cars
    const taxi = own.find((c) => c.sector === 'taxi')!.units[0];
    if (taxi.kind === 'taxi') taxi.cfg.fleet = { used: Math.max(2, SITE[taxi.site].size - 8) };
    const air = own.find((c) => c.sector === 'airline')!.units[0];
    if (air.kind === 'airline') air.cfg.planes.push({ ...air.cfg.planes[0], id: 'second' });
    expect(audit(base)).toBeNull();
  });
  const written = (id: string, v: number) => {
    // some letters depend on the dice, for example on which owner writes
    for (let k = 0; k < 40; k++) {
      const g = structuredClone(base);
      g.inbox = [];
      g.flags[`n_${id}`] = v;
      for (let i = 0; i < k; i++) makePerson(g, 'manager', 5);
      const m = send(g, LETTER[id]);
      if (m) return { g, m };
    }
    return null;
  };

  for (const e of DRAWN) {
    it(`${e.id}: every wording, every answer`, () => {
      const seen = new Set<string>();
      for (let v = 0; v < 4; v++) {
        const first = written(e.id, v);
        expect(first, `${e.id} is never sent`).not.toBeNull();
        const { m } = first!;
        for (const t of words(m)) expect(broken(t), `${e.id}/${v}: ${t}`).toBe(false);
        expect(m.title.length, m.title).toBeLessThan(75);
        expect(m.opts!.length).toBeGreaterThan(1);
        expect(new Set(m.opts!.map((o) => o.label)).size).toBe(m.opts!.length);
        seen.add(m.title);
        for (let i = 0; i < m.opts!.length; i++) {
          const x = written(e.id, v)!;
          const said = answer(x.g, x.m.id, i);
          expect(said).toBeTruthy();
          expect(broken(said!), `${e.id}/${v}/${i}: ${said}`).toBe(false);
          for (const n of x.g.news) expect(broken(n.t) || broken(n.b), `${n.t} / ${n.b}`).toBe(false);
          for (const u of mine(x.g).flatMap((c) => c.units)) for (const f of u.fx) expect(broken(f.label), f.label).toBe(false);
          expect(audit(x.g), `${e.id}/${v}/${i}`).toBeNull();
        }
      }
      // nobody wants to read the same letter twice
      expect(seen.size, [...seen].join(' | ')).toBeGreaterThan(1);
    });
  }
  it('has an answer for the case that nobody answers', () => {
    for (const e of DRAWN) {
      const { m } = written(e.id, 0)!;
      for (const i of [e.mgr, e.ceo, e.def]) if (i !== undefined) expect(m.opts![i], e.id).toBeTruthy();
    }
  });
  it('about money lent to a friend is followed by a second one', () => {
    for (let v = 0; v < 3; v++) {
      const ends = new Set<string>();
      for (let k = 0; k < 24; k++) {
        const x = written('friend', v)!;
        expect(answer(x.g, x.m.id, 0)).toMatch(/^You transferred/);
        for (let i = 0; i < k; i++) makePerson(x.g, 'manager', 5);
        x.g.week = x.g.flags.friend - 1;
        x.g.inbox = [];
        friendWrites(x.g);
        expect(x.g.inbox.length).toBe(0);
        x.g.week++;
        friendWrites(x.g);
        const m = x.g.inbox.find((q) => q.from.includes('friend'));
        expect(m, `wording ${v}`).toBeTruthy();
        for (const t of words(m!)) expect(broken(t), t).toBe(false);
        ends.add(m!.title);
        expect(x.g.flags.friend).toBeUndefined();
      }
      expect(ends.size).toBe(3);
    }
  });
});

describe('letters', () => {
  let g: Game;
  let c: Company;
  const places = (n: number) => {
    for (const { id: site } of freeSites(g, 'coffee').slice(0, n)) {
      const u = draft(g, c, site, 'coffee', 'classic');
      u.rent = rentFor(g, site);
      expect(openLocation(g, c, u)).toBeNull();
    }
    while (c.units.some((u) => u.build > 0)) nextWeek(g);
  };
  beforeEach(() => {
    g = newGame({ name: 'Pupil', face: 1, start: 'heir', seed: 11 });
    const x = found(g, YOU, { name: 'First Cup', color: 0x224466, glyph: 'coffee' }, 'coffee', 4e6);
    if (typeof x === 'string') throw new Error(x);
    c = x;
  });
  const run = (skill: number) => {
    places(4);
    for (let i = 0; i < 6; i++) nextWeek(g);
    if (skill) for (const u of c.units) u.mgr = makePerson(g, 'manager', skill);
    g.inbox = [];
    let asked = 0;
    let answered = 0;
    for (let i = 0; i < 400; i++) {
      g.flags = Object.fromEntries(Object.entries(g.flags).filter(([k]) => !k.startsWith('ev_')));
      eventWeek(g);
      for (const m of g.inbox) {
        if (m.by) {
          answered++;
          expect(m.read).toBe(true);
          expect(m.done).toBeTruthy();
        } else if (m.opts) asked++;
      }
      g.inbox = [];
    }
    expect(audit(g)).toBeNull();
    return answered / (asked + answered);
  };
  it('all come to you while there is no manager', () => expect(run(0)).toBe(0));
  it('about everyday matters stay with good managers', () => expect(run(8)).toBeGreaterThan(0.3));
  it('from a rival manager promise exactly the person who then starts', () => {
    places(1);
    for (let i = 0; i < 12; i++) nextWeek(g);
    const u = c.units[0];
    const m = send(g, LETTER.talent)!;
    expect(m).not.toBeNull();
    expect(answer(g, m.id, 0)).toMatch(/started on Monday/);
    expect(u.mgr?.name).toBe(m.from);
    const hint = m.opts![0].hint!;
    expect(hint).toContain(`Skill ${overall(u.mgr!.sk).toFixed(1)} of 10`);
    expect(hint.startsWith(`$${Math.round(u.mgr!.pay).toLocaleString('en-US')} a week`)).toBe(true);
    expect(u.auto).toBe(true);
    expect(audit(g)).toBeNull();
  });
  it('are not repeated word for word for years', () => {
    places(3);
    const last = new Map<string, string>();
    let n = 0;
    for (let w = 0; w < 125; w++) {
      g.inbox = [];
      nextWeek(g);
      for (const m of g.inbox.filter((x) => x.opts && DRAWN.some((e) => e.id === x.ev))) {
        n++;
        expect(m.title, m.ev).not.toBe(last.get(m.ev!));
        last.set(m.ev!, m.title);
      }
    }
    expect(n).toBeGreaterThan(35);
    expect(last.size).toBeGreaterThan(18);
  }, 30_000);
  it('leave the big decisions to you', () => {
    for (const id of ['board', 'hostile', 'interview', 'friend', 'hot', 'cousin', 'leaving', 'empty']) {
      const e = LETTER[id];
      expect(e, id).toBeTruthy();
      expect(e.mgr ?? e.ceo).toBeUndefined();
    }
    expect(waiting(g).length).toBe(0);
  });
});
