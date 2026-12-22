import type { WatchedPage } from './firstWindowWatch';
import { watchFirstWindow } from './firstWindowWatch';
import type { RecoveryService } from './services/RecoveryService';
import type { UpdateSafetyService } from './services/UpdateSafetyService';
import type { HealthCheckResult, UpdateStateRecord } from './services/UpdateTypes';

export interface UpdatedWindowDeps {
  safety: Pick<UpdateSafetyService, 'saveUpdateState'>;
  recovery: Pick<RecoveryService, 'handleWindowFailure'>;
  logError: (message: string) => void;
}

// A full disk must neither keep the window from opening nor hide the recovery box.
function saveState(state: UpdateStateRecord, deps: UpdatedWindowDeps): void {
  try {
    deps.safety.saveUpdateState(state);
  } catch (err) {
    deps.logError(`[ERR_UPDATE_STATE] Could not record the state of the update: ${String(err)}`);
  }
}

function reportBroken(reason: string, state: UpdateStateRecord, deps: UpdatedWindowDeps): void {
  const error = `[ERR_UPDATE_WINDOW] ${reason} Expected the window of "${state.targetVersion}" to open.`;
  const failed: UpdateStateRecord = { ...state, status: 'failed', error };
  deps.logError(error);
  saveState(failed, deps);
  deps.recovery.handleWindowFailure(error, failed);
}

// A library that was put back stays recorded as such: that is what the recovery did, whatever the window does now.
function confirmWindow(state: UpdateStateRecord, deps: UpdatedWindowDeps): void {
  const confirmed: UpdateStateRecord = { ...state, windowPending: undefined };
  saveState(state.rolledBack ? confirmed : { ...confirmed, status: 'verified', error: undefined }, deps);
}

/**
 * Opens the first window. From the first start after an update until its window has worked once, a window that cannot
 * be created, does not load or stays blank offers the recovery options (#21): the health check looks only at the
 * library, so such an update was "verified" and the person saw nothing at all. `windowPending` is written before the
 * window opens, because closing a blank window early says nothing, and the next start has to look again.
 *
 * Usage:
 *   openWindowAfterUpdate(healthResult, () => createWindow().webContents, { safety, recovery, logError });
 */
export function openWindowAfterUpdate(
  health: HealthCheckResult,
  open: () => WatchedPage,
  deps: UpdatedWindowDeps,
): void {
  if (!health.state || !(health.needed || health.state.windowPending)) {
    open();
    return;
  }
  const state: UpdateStateRecord = { ...health.state, windowPending: true };
  saveState(state, deps);
  const onBroken = (reason: string) => reportBroken(reason, state, deps);
  try {
    watchFirstWindow(open(), { onBroken, onHealthy: () => confirmWindow(state, deps) });
  } catch (err) {
    onBroken(err instanceof Error ? err.message : String(err));
  }
}
