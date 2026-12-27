import { expect, it } from 'vitest';
import { frenzy } from './helpers';

it.each([[24, 'banker'], [27, 'heir'], [38, 'barista']])('random buttons never break an empire (%i, %s)', (seed, start) => {
  expect(frenzy(seed, start, 100, 4e8).week).toBe(100);
}, 40000);
