import { describe, expect, it } from 'vitest';
import { AI_CANCELLED, isAiCancelled } from '../aiCancel';

describe('isAiCancelled', () => {
  it.each([
    ['the error itself', new Error(AI_CANCELLED)],
    ['the error as IPC words it', new Error(`Error invoking remote method 'ask:send': Error: ${AI_CANCELLED}`)],
    ['a serialized error', { message: AI_CANCELLED }],
  ])('recognizes %s', (_case, err) => {
    expect(isAiCancelled(err)).toBe(true);
  });

  it.each([[new Error('fetch failed')], [null], [undefined], [42]])('does not take %s for a cancel', (err) => {
    expect(isAiCancelled(err)).toBe(false);
  });
});
