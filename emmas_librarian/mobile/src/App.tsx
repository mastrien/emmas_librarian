import React from 'react';
import { LocalBoot } from './LocalBoot';
import type { LocalWorkspace } from './local/LocalWorkspace';

/** What the app needs from the phone, so tests can stand in for it. */
export interface LocalAppEnvironment {
  /** Opens the phone's workspace from its storage. */
  open: () => Promise<LocalWorkspace>;
  /** Reads the pairing QR code with the camera, where the app can. */
  scan?: () => Promise<string>;
  /** The least time the opening screen stays, so it does not flash. */
  minimumSplashMs?: number;
}

/**
 * The phone app, on the library it keeps for itself.
 *
 * @example <App environment={browserLocalEnvironment(parts)} />
 */
export const App: React.FC<{ environment: LocalAppEnvironment }> = ({ environment }) => (
  <LocalBoot local={environment} />
);
