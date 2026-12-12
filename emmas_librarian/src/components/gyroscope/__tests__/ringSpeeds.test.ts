import { describe, expect, it } from 'vitest';
import { ringSpeedTargets } from '../ringSpeeds';

describe('ringSpeedTargets', () => {
  it.each([
    ['bursts the inner ring in the first 2 s of every 10', 11, 'idle' as const, [5, 1, 1]],
    ['rests outside that window', 12, 'idle' as const, [1, 1, 1]],
    ['speeds the middle ring while thinking', 5, 'thinking' as const, [1, 12.5, 1]],
    ['speeds the outer ring while answering', 5, 'speaking' as const, [1, 1, 12.5]],
  ])('%s', (_case, time, state, expected) => {
    expect(ringSpeedTargets(time, state)).toEqual(expected);
  });

  it('scales every ring by the overall speed', () => {
    expect(ringSpeedTargets(5, 'idle', 2)).toEqual([2, 2, 2]);
  });
});
