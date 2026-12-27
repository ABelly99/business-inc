import { expect, it } from 'vitest';
import { frenzy } from './helpers';

it.each([[1, 'student'], [2, 'barista'], [3, 'heir']])('random buttons never break a small career (%i, %s)', (seed, start) => {
  expect(frenzy(seed, start, 160).week).toBe(160);
}, 40000);
