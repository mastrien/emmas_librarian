// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { AttemptWindow } from '../AttemptWindow';

describe('AttemptWindow', () => {
  it('counts what an address did inside the window, and forgets it after', () => {
    let clock = 1_000;
    const window = new AttemptWindow(60_000, () => clock);
    window.note('a');
    window.note('a');
    window.note('b');
    expect([window.count('a'), window.count('b'), window.count('c')]).toEqual([2, 1, 0]);

    clock += 60_001;
    expect(window.count('a')).toBe(0);
  });
});
