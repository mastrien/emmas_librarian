import type { UpdateSafetyService } from './services/UpdateSafetyService';
import type { RecoveryService } from './services/RecoveryService';
import type { UpdateStateRecord } from './services/UpdateTypes';
import { isRecordedUpdateRunning } from './recordedUpdate';

export type StartupRecoveryState = Pick<UpdateSafetyService, 'getUpdateState' | 'saveUpdateState'>;
export type StartupRecoveryPrompt = Pick<RecoveryService, 'handlePostUpdateFailure'>;

/**
 * Offers the post-update recovery dialog when startup threw before the health check could run
 * (v1.2.0 failed this way: the library never opened). Only for the version the recorded update
 * installed, so an unrelated failure months later does not offer an old snapshot.
 *
 * Usage:
 *   if (!offerRecoveryAfterFailedStartup(err, app.getVersion(), safety, recovery)) dialog.showErrorBox(...);
 */
export function offerRecoveryAfterFailedStartup(
  error: unknown,
  runningVersion: string,
  safety: StartupRecoveryState,
  recovery: StartupRecoveryPrompt,
): boolean {
  const state = safety.getUpdateState();
  if (!state?.snapshotPath || state.status === 'verified') return false;
  if (!wasInstalledByRecordedUpdate(state, runningVersion)) return false;
  const message = error instanceof Error ? error.message : String(error);
  const failedState = { ...state, status: 'failed' as const, error: message };
  safety.saveUpdateState(failedState);
  recovery.handlePostUpdateFailure(message, failedState);
  return true;
}

// Without a version number in the record, only the first start after that update is a safe match.
function wasInstalledByRecordedUpdate(state: UpdateStateRecord, runningVersion: string): boolean {
  if (!isRecordedUpdateRunning(state, runningVersion)) return false;
  return state.targetVersion === runningVersion || state.status === 'pending_verification';
}
