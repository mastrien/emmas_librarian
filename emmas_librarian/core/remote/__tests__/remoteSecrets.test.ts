// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { newRemoteSecret, sameSecret } from '../remoteSecrets';

describe('newRemoteSecret', () => {
  it('answers 256 bits of a new secret each time, safe in a header', () => {
    const secret = newRemoteSecret();

    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newRemoteSecret()).not.toBe(secret);
  });
});

describe('sameSecret', () => {
  it('accepts the same secret', () => {
    expect(sameSecret('abc123', 'abc123')).toBe(true);
  });

  it.each([
    ['another of the same length', 'abc124'],
    ['only its beginning', 'abc'],
    ['nothing', ''],
  ])('refuses %s', (_label, given) => {
    expect(sameSecret(given, 'abc123')).toBe(false);
  });
});
