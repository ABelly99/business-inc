import { describe, expect, it } from 'vitest';
import { newGame } from '../src/sim/game';
import { live } from '../src/sim/own';
import { pack, unpack } from '../src/sim/save';
import { nextWeek } from '../src/sim/week';
import { worth } from '../src/sim/wealth';
import { audit, dice, monkey } from './helpers';

describe('the world without you', () => {
  it('runs for six years with balanced books and living rivals', () => {
    const g = newGame({ name: 'Nobody', face: 1, start: 'student', seed: 11 });
    expect(audit(g)).toBeNull();
    for (let i = 0; i < 312; i++) {
      nextWeek(g);
      const bad = audit(g);
      if (bad) throw new Error(bad);
    }
    expect(live(g).filter((c) => c.ai && c.units.length).length).toBeGreaterThan(7);
  }, 120_000);
});
describe('saves', () => {
  it('play the same way from the same seed', () => {
    const run = () => {
      const g = newGame({ name: 'Twin', face: 1, start: 'barista', seed: 5 });
      for (let i = 0; i < 30; i++) nextWeek(g);
      return pack(g);
    };
    expect(run()).toBe(run());
  }, 60_000);
  it('continue after loading', () => {
    const g = newGame({ name: 'Saver', face: 1, start: 'banker', seed: 9 });
    const d = dice(9);
    for (let i = 0; i < 20; i++) {
      monkey(g, d);
      nextWeek(g);
    }
    const h = unpack(pack(g));
    expect(h).not.toBeNull();
    expect(Math.abs(worth(h!) / worth(g) - 1)).toBeLessThan(1e-6);
    for (let i = 0; i < 10; i++) nextWeek(h!);
    expect(audit(h!)).toBeNull();
  }, 60_000);
  it('refuse damaged files', () => {
    const s = pack(newGame({ name: 'X', face: 1, start: 'barista', seed: 1 }));
    expect(unpack(s.replace('"week":0', '"week":9'))).toBeNull();
    expect(unpack(s.slice(0, -40))).toBeNull();
    expect(unpack('hello')).toBeNull();
  }, 60_000);
});
