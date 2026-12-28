import { describe, expect, it } from 'vitest';
import { isRecordedUpdateRunning } from '../recordedUpdate';

describe('isRecordedUpdateRunning', () => {
  it.each([
    ['the version it installed', '1.6.1', '1.6.1', true],
    ['the version it replaced', '1.6.1', '1.6.0', false],
    ['a version installed by hand later', '1.6.1', '1.6.2', false],
    ['another version, when the updater gave no number', 'latest', '1.6.1', true],
    ['the version it replaced, when the updater gave no number', 'latest', '1.6.0', false],
    ['another version, when no target was recorded', undefined, '1.6.1', true],
  ])('for %s', (_name, targetVersion, runningVersion, expected) => {
    const state = { status: 'failed' as const, fromVersion: '1.6.0', targetVersion };

    expect(isRecordedUpdateRunning(state, runningVersion)).toBe(expected);
  });
});
