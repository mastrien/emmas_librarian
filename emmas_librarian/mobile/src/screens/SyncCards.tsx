import React from 'react';
import type { PendingChange } from '../local/describePending';
import type { LocalWorkspace, WorkspaceStatus } from '../local/LocalWorkspace';
import { agoLabel } from './agoLabel';
import { UnpairPanel } from './UnpairPanel';

const headline = (status: WorkspaceStatus): string => {
  if (status.lastError) return 'A última troca falhou';
  return status.lastSyncAt ? 'Em dia com o computador' : 'Pareado com o computador';
};

const SIGN_CLASS = { '+': 'add', '~': 'edit', '−': 'remove' } as const;

/** How things stand, and the button that exchanges them. */
export const StandingCard: React.FC<{ status: WorkspaceStatus; problem: string | null; onSync: () => void }> = ({
  status,
  problem,
  onSync,
}) => {
  const settled = !status.lastError && status.lastSyncAt !== null;
  return (
    <section className="m-card">
      <div className="m-standing">
        <span className={`m-standing__mark${settled ? ' is-settled' : ''}`} aria-hidden="true">
          {settled ? '✓' : '…'}
        </span>
        <div>
          <h2>{headline(status)}</h2>
          <p className="m-small">
            Última troca {status.lastSyncAt ? agoLabel(status.lastSyncAt) : 'nunca'} · cifrada de ponta a ponta
          </p>
        </div>
      </div>
      {(problem ?? status.lastError) && (
        <p className="m-note m-note--error" role="alert">
          {problem ?? status.lastError}
        </p>
      )}
      <button className="m-button m-button--primary m-button--wide" disabled={status.syncing} onClick={onSync}>
        {status.syncing ? 'Sincronizando…' : 'Sincronizar agora'}
      </button>
    </section>
  );
};

/** What the computer still has to decide on, line by line. */
export const PendingCard: React.FC<{ changes: PendingChange[] }> = ({ changes }) => (
  <section className="m-card">
    <h2 className="m-card__label">Aguardando confirmação no computador ({changes.length})</h2>
    {changes.length === 0 ? (
      <p className="m-small">Nada aguardando o computador.</p>
    ) : (
      <>
        <ul className="m-changes">
          {changes.map((change) => (
            <li key={change.id}>
              <span className={`m-changes__sign m-changes__sign--${SIGN_CLASS[change.sign]}`}>{change.sign}</span>
              {change.label}
            </li>
          ))}
        </ul>
        <p className="m-small">
          Nada disso vale até você aplicar no computador. Se for rejeitado, o celular desfaz a alteração na próxima
          sincronização.
        </p>
      </>
    )}
  </section>
);

/** The code both devices show, and the way to undo the pairing. */
export const PairingCard: React.FC<{ workspace: LocalWorkspace; code: string | null }> = ({ workspace, code }) => (
  <section className="m-card">
    <h2 className="m-card__label">Segurança do pareamento</h2>
    {code && (
      <>
        <p className="m-small">Código de verificação do computador. Confira se é o mesmo nos dois aparelhos.</p>
        <p className="m-codebox">
          <code className="m-code">{code}</code>
        </p>
      </>
    )}
    <UnpairPanel workspace={workspace} />
    <p className="m-small">
      Antes de apagar, o celular mostra um aviso com as alterações pendentes que seriam perdidas.
    </p>
  </section>
);
