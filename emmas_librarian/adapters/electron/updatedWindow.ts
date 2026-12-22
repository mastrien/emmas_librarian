import type { WatchedPage } from './firstWindowWatch';
import { watchFirstWindow } from './firstWindowWatch';
import type { RecoveryService } from './services/RecoveryService';
import type { UpdateSafetyService } from './services/UpdateSafetyService';
import type { HealthCheckResult, UpdateStateRecord } from './services/UpdateTypes';

const WINDOW_FAILURE = '[ERR_UPDATE_WINDOW]';

export interface UpdatedWindowDeps {
  safety: Pick<UpdateSafetyService, 'saveUpdateState'>;
  recovery: Pick<RecoveryService, 'handleWindowFailure'>;
  logError: (message: string) => void;
}

const failedByWindow = (state: UpdateStateRecord): boolean =>
  state.status === 'failed' && !state.rolledBack && (state.error ?? '').startsWith(WINDOW_FAILURE);

/**
 * Opens the first window. On the first start after an update, and on the next ones while its window has not worked,
 * a window that cannot be created, does not load or stays blank offers the recovery options (#21): the health check
 * looks only at the library, so such an update was "verified" and the person saw nothing at all.
 *
 * Usage:
 *   openWindowAfterUpdate(healthResult, () => createWindow().webContents, { safety, recovery, logError });
 */
export function openWindowAfterUpdate(
  health: HealthCheckResult,
  open: () => WatchedPage,
  deps: UpdatedWindowDeps,
): void {
  const { state } = health;
  if (!state || !(health.needed || failedByWindow(state))) {
    open();
    return;
  }
  const onBroken = (reason: string) => {
    const error = `${WINDOW_FAILURE} ${reason} Expected the window of "${state.targetVersion}" to open.`;
    const failed: UpdateStateRecord = { ...state, status: 'failed', error };
    deps.logError(error);
    deps.safety.saveUpdateState(failed);
    deps.recovery.handleWindowFailure(error, failed);
  };
  const onHealthy = () => {
    if (failedByWindow(state)) deps.safety.saveUpdateState({ ...state, status: 'verified', error: undefined });
  };
  try {
    watchFirstWindow(open(), { onBroken, onHealthy });
  } catch (err) {
    onBroken(err instanceof Error ? err.message : String(err));
  }
}
