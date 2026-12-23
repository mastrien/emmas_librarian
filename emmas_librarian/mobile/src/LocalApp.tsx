import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { LocalWorkspace } from './local/LocalWorkspace';
import { SessionProvider } from './session/SessionContext';
import { libraryRoutes } from './libraryRoutes';
import { CurrentProjectRedirect } from './screens/CurrentProjectRedirect';
import { SettingsScreen } from './screens/SettingsScreen';
import { SyncScreen } from './screens/SyncScreen';

/**
 * The app on the phone with its own library: its projects, the sync (pairing and unpairing are
 * there) and Ajustes, for how it looks.
 *
 * @example <LocalApp workspace={workspace} onScan={scanQrCode} />
 */
export const LocalApp: React.FC<{ workspace: LocalWorkspace; onScan?: () => Promise<string> }> = ({
  workspace,
  onScan,
}) => (
  <SessionProvider reader={workspace.reader} workspace={workspace}>
    <HashRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/projects" replace />} />
        {libraryRoutes()}
        <Route path="/articles" element={<CurrentProjectRedirect tab="articles" />} />
        <Route path="/diary" element={<CurrentProjectRedirect tab="diary" />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/sync" element={<SyncScreen onScan={onScan} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  </SessionProvider>
);
