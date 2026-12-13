import { describe, expect, it } from 'vitest';
import { movedToGap } from '../categoryOrder';

describe('movedToGap', () => {
  it.each([
    ['the first to the end', 0, 3, ['b', 'c', 'a']],
    ['the last to the top', 2, 0, ['c', 'a', 'b']],
    ['the first after the second', 0, 2, ['b', 'a', 'c']],
  ])('moves %s', (_case, from, gap, expected) => {
    expect(movedToGap(['a', 'b', 'c'], from, gap)).toEqual(expected);
  });

  it.each([
    ['onto its own upper gap', 1, 1],
    ['onto its own lower gap', 1, 2],
    ['with no gap', 1, null],
    ['from outside the list', -1, 0],
  ])('changes nothing when dropped %s', (_case, from, gap) => {
    expect(movedToGap(['a', 'b', 'c'], from, gap)).toBeNull();
  });
});
