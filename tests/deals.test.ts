import { beforeEach, describe, expect, it } from 'vitest';
import { found, special } from '../src/sim/actions';
import { newGame } from '../src/sim/game';
import { affordable, cap, fair, inject, ipo, ipoBlock, merge, perShare, squeeze, tender, trade, tradeQuote } from '../src/sim/market';
import { bossOf, childrenOf, group, live, mine, stake, wouldLoop, YOU, yours } from '../src/sim/own';
import { makePerson } from '../src/sim/people';
import type { Company, Game } from '../src/sim/types';
import { nextWeek } from '../src/sim/week';
import { worth } from '../src/sim/wealth';
import { audit } from './helpers';

const look = (name: string) => ({ name, color: 0x224466, glyph: 'coffee' as const });
let g: Game;
const make = (who: string, name: string, sector: Parameters<typeof found>[3], x: number) => {
  const c = found(g, who, look(name), sector, x);
  if (typeof c === 'string') throw new Error(c);
  return c;
};
const listed = () => live(g).filter((c) => c.listed !== null && !yours(g, c.id)).sort((a, b) => cap(g, a) - cap(g, b));
beforeEach(() => {
  g = newGame({ name: 'Dealer', face: 1, start: 'heir', seed: 77 });
  g.you.cash = 5e8;
});

describe('ownership', () => {
  it('reaches through a chain of companies', () => {
    const top = make(YOU, 'Top Holding', 'holding', 1e6);
    const mid = make(top.id, 'Middle Holding', 'holding', 5e5);
    const low = make(mid.id, 'Low Coffee', 'coffee', 2e5);
    expect(bossOf(g, low.id)).toBe(YOU);
    expect(yours(g, low.id)).toBe(true);
    expect(mine(g).map((c) => c.id)).toEqual(expect.arrayContaining([top.id, mid.id, low.id]));
    expect(childrenOf(g, top.id).map((c) => c.id)).toContain(mid.id);
    expect(group(g, low.id).length).toBe(3);
    expect(wouldLoop(g, low.id, top.id)).toBe(true);
    expect(inject(g, low.id, top, 1000)).not.toBeNull();
    expect(audit(g)).toBeNull();
  });
  it('founding a company does not change what you are worth', () => {
    const was = worth(g);
    make(YOU, 'Just Paper', 'holding', 1e6);
    expect(Math.abs(worth(g) / was - 1)).toBeLessThan(0.002);
  });
  it('pays dividends to all owners by their share', () => {
    const c = make(YOU, 'Cash Cow', 'holding', 1e6);
    const part = c.shares * 0.4;
    c.holders[YOU] -= part;
    c.holders.p_merrick = part;
    const cash = g.you.cash;
    const other = g.people.p_merrick.other;
    expect(special(g, c, 100e3)).toBeNull();
    expect(g.you.cash - cash).toBeCloseTo(60e3, 0);
    expect(g.people.p_merrick.other - other).toBeCloseTo(40e3, 0);
    expect(audit(g)).toBeNull();
  });
});

describe('the exchange', () => {
  it('charges a little for buying and selling at once', () => {
    const c = listed()[3];
    const cash = g.you.cash;
    const n = Math.floor(affordable(g, YOU, c) * 0.01);
    expect(trade(g, YOU, c.id, n)).toBeNull();
    expect(c.holders[YOU]).toBeCloseTo(n, 6);
    expect(trade(g, YOU, c.id, -n)).toBeNull();
    expect(c.holders[YOU]).toBeUndefined();
    expect(g.you.cash).toBeLessThan(cash);
    expect(audit(g)).toBeNull();
  });
  it('asks a higher price for a large order', () => {
    const c = listed()[5];
    const small = tradeQuote(g, YOU, c, 100);
    const large = tradeQuote(g, YOU, c, c.shares * 0.1);
    expect(large.avg).toBeGreaterThan(small.avg);
  });
  it('lets a tender offer win control and a squeeze-out finish it', () => {
    const c = listed()[0];
    let r = tender(g, YOU, c.id, 0.9);
    for (let i = 0; i < 4 && !r.ok; i++) {
      for (let k = 0; k < 7; k++) nextWeek(g);
      g.you.cash = 5e8;
      r = tender(g, YOU, c.id, 1);
    }
    expect(r.ok).toBe(true);
    expect(yours(g, c.id)).toBe(true);
    expect(audit(g)).toBeNull();
    if (stake(c, YOU) >= 0.9) {
      expect(squeeze(g, YOU, c)).toBeNull();
      expect(stake(c, YOU)).toBeCloseTo(1, 6);
    }
    expect(audit(g)).toBeNull();
  }, 20000);
});

describe('listing and merging', () => {
  /** An established company without having to play for years. */
  const grown = (name: string, sector: 'coffee' | 'taxi' = 'coffee'): Company => {
    const rival = live(g).filter((x) => x.ai && x.sector === sector && !yours(g, x.id) && x.units.length > 1).sort((a, b) => fair(g, b) - fair(g, a))[0];
    for (const h of Object.keys(rival.holders)) if (h !== YOU) {
      rival.holders[YOU] = (rival.holders[YOU] ?? 0) + rival.holders[h];
      if (g.cos[h]) {
        g.cos[h].books.stakes -= g.cos[h].cost[rival.id] ?? 0;
        g.cos[h].books.kept -= g.cos[h].cost[rival.id] ?? 0;
        delete g.cos[h].cost[rival.id];
      }
      delete rival.holders[h];
    }
    rival.ai = null;
    rival.listed = null;
    rival.name = name;
    rival.founded = -300;
    rival.hq.site = 'o3';
    rival.hq.floors = { exec: 1, finance: 1 };
    rival.ceo = makePerson(g, 'ceo', 8);
    return rival;
  };
  it('brings in money and outside owners', () => {
    const c = grown('Ready Coffee');
    expect(audit(g)).toBeNull();
    expect(ipoBlock(g, c)).toContain('Needs a finance chief');
    c.hq.exec.cfo = makePerson(g, 'cfo', 7);
    for (let i = 0; i < 40; i++) nextWeek(g);
    const why = ipoBlock(g, c);
    if (why.length) throw new Error(why.join(', '));
    expect(audit(g)).toBeNull();
    const cash = c.books.cash;
    const r = ipo(g, c, { fresh: 0.2, old: 0.1, ask: 0.95 });
    expect(r.ok).toBe(true);
    expect(c.listed).toBe(g.week);
    expect(c.books.cash).toBeGreaterThan(cash);
    expect(stake(c, YOU)).toBeLessThan(0.8);
    expect(audit(g)).toBeNull();
    for (let i = 0; i < 8; i++) nextWeek(g);
    expect(audit(g)).toBeNull();
  }, 20000);
  it('turns two companies into one', () => {
    const a = grown('First Coffee');
    const b = grown('Second Coffee');
    inject(g, YOU, a, 5e6);
    const doors = a.units.length + b.units.length;
    const value = fair(g, a) + fair(g, b);
    expect(merge(g, a, b)).toBeNull();
    expect(b.dead).toBe(true);
    expect(a.units.length).toBe(doors);
    expect(a.units.every((u) => u.co === a.id)).toBe(true);
    expect(fair(g, a)).toBeGreaterThan(value * 0.85);
    expect(perShare(g, a)).toBeGreaterThan(0);
    expect(audit(g)).toBeNull();
    for (let i = 0; i < 8; i++) nextWeek(g);
    expect(audit(g)).toBeNull();
  }, 20000);
});
