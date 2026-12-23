import React from 'react';
import { ScreenHeader } from '../components';
import { useWorkspace } from '../session/SessionContext';
import { AddressCard } from './AddressCard';
import { PairCard } from './PairCard';
import { PairingCard, PendingCard, StandingCard } from './SyncCards';
import { UndoneCard } from './UndoneChanges';

/** Pairing while there is none; after it, how things stand, what waits and the pairing itself. */
const SyncBody: React.FC<{ onScan?: () => Promise<string> }> = ({ onScan }) => {
  const { workspace, status } = useWorkspace();
  if (!workspace || !status) return null;
  if (!status.pairedTo) return <PairCard onPair={(text) => workspace.pair(text)} onScan={onScan} />;
  // A failure is kept in the status, where the card reads it.
  const sync = () => void workspace.syncNow().catch(() => undefined);
  return (
    <>
      <StandingCard status={status} onSync={sync} />
      <AddressCard status={status} onMove={(typed) => workspace.moveTo(typed)} />
      <UndoneCard changes={workspace.undoneList()} onDismiss={(ids) => workspace.dismissUndone(ids)} />
      <PendingCard changes={workspace.pendingList()} />
      <PairingCard workspace={workspace} code={status.verificationCode} />
    </>
  );
};

/**
 * Sync with the computer: pair, sync now, see what waits for it, and unpair (which forgets the copy).
 *
 * @example <Route path="/sync" element={<SyncScreen onScan={scanQrCode} />} />
 */
export const SyncScreen: React.FC<{ onScan?: () => Promise<string> }> = ({ onScan }) => (
  <main className="m-screen">
    <ScreenHeader title="Sincronização" back="/projects" centered />
    <SyncBody onScan={onScan} />
  </main>
);
