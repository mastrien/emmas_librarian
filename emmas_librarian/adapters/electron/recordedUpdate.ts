import type { UpdateStateRecord } from './services/UpdateTypes';

const VERSION_NUMBER = /^\d+\.\d+\.\d+/;

/**
 * Says whether the running program is the one the recorded update installed. The updater sometimes reports no version
 * ('unknown', 'latest'); any version other than the one it replaced is then the best match available.
 *
 * Usage:
 *   isRecordedUpdateRunning({ status: 'failed', fromVersion: '1.6.0', targetVersion: '1.6.1' }, '1.6.0'); // false
 */
export function isRecordedUpdateRunning(state: UpdateStateRecord, runningVersion: string): boolean {
  if (VERSION_NUMBER.test(state.targetVersion ?? '')) return state.targetVersion === runningVersion;
  return state.fromVersion !== runningVersion;
}
