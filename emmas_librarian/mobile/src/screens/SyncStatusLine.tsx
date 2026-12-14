import React from 'react';
import { Link } from 'react-router-dom';
import type { WorkspaceStatus } from '../local/LocalWorkspace';
import { agoLabel } from './agoLabel';

/** How the library stands with the computer, in one line. */
function standingText(status: WorkspaceStatus): { text: string; tone: 'ok' | 'waiting' | 'off' } {
  if (!status.pairedTo) return { text: 'Biblioteca só neste celular', tone: 'off' };
  if (status.lastError) return { text: 'A última troca falhou', tone: 'waiting' };
  if (status.pendingChanges > 0) return { text: `${status.pendingChanges} aguardando o computador`, tone: 'waiting' };
  if (!status.lastSyncAt) return { text: 'Pareado com o computador', tone: 'off' };
  // The computer never sends its name: `pairedTo` is the name this phone paired under.
  return { text: `Em dia com o computador · ${agoLabel(status.lastSyncAt)}`, tone: 'ok' };
}

/** @example <SyncStatusLine status={status} /> */
export const SyncStatusLine: React.FC<{ status: WorkspaceStatus }> = ({ status }) => {
  const { text, tone } = standingText(status);
  return (
    <>
      <span className={`m-dot m-dot--${tone}`} aria-hidden="true" />
      {text}
    </>
  );
};

/** The button at the top of Projetos that leads to the sync controls. */
export const SyncButton: React.FC = () => (
  <Link to="/settings" className="m-iconbutton" aria-label="Sincronização">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5" />
    </svg>
  </Link>
);
