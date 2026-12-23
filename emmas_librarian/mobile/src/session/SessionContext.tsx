import React, { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import type { LocalWorkspace, WorkspaceStatus } from '../local/LocalWorkspace';
import type { ProjectReader } from '../reader/ProjectReader';

export interface Session {
  /** The library on screen; null only outside a SessionProvider. */
  reader: ProjectReader | null;
  /** The phone's library and its sync; left out by tests of screens that do not use it. */
  workspace?: LocalWorkspace | null;
}

const SessionContext = createContext<Session>({ reader: null });

/**
 * The library the screens read.
 *
 * @example const reader = useReader(); const projects = await reader.listProjects();
 */
export function useReader(): ProjectReader {
  const { reader } = useContext(SessionContext);
  if (!reader) throw new Error('useReader was called with no library; expected a screen under a SessionProvider');
  return reader;
}

/**
 * Puts a session where the app would, for tests and for the app itself.
 *
 * @example <SessionProvider reader={reader} ><ProjectsScreen /></SessionProvider>
 */
export const SessionProvider: React.FC<Session & { children: React.ReactNode }> = ({
  reader,
  workspace = null,
  children,
}) => <SessionContext.Provider value={{ reader, workspace }}>{children}</SessionContext.Provider>;

/**
 * The phone's workspace and its status, redrawn when a sync starts, ends or a pairing is made.
 *
 * @example const { workspace, status } = useWorkspace(); status?.pendingChanges
 */
export function useWorkspace(): { workspace: LocalWorkspace | null; status: WorkspaceStatus | null } {
  const { workspace } = useContext(SessionContext);
  const subscribe = useCallback(
    (listener: () => void) => workspace?.subscribe(listener) ?? (() => undefined),
    [workspace],
  );
  // The count is the snapshot: it changes exactly when the status may have, and is a plain number React can compare.
  useSyncExternalStore(subscribe, () => workspace?.changeCount() ?? 0);
  return { workspace: workspace ?? null, status: workspace?.status() ?? null };
}
