import React, { useState } from 'react';
import { errorText } from '../errorText';
import type { WorkspaceStatus } from '../local/LocalWorkspace';

interface AddressCardProps {
  status: WorkspaceStatus;
  /** Tries the address, and keeps it only when the paired computer answers there; rejects with the reason. */
  onMove: (typed: string) => Promise<unknown>;
}

/** The new address being typed, and why the last one tried was not kept. */
const AddressForm: React.FC<AddressCardProps> = ({ status, onMove }) => {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const move = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    await onMove(typed).then(
      () => setTyped(''),
      (reason: unknown) => setError(errorText(reason)),
    );
  };
  return (
    <form onSubmit={(event) => void move(event)}>
      <p className="m-small">
        O endereço muda quando a rede dá outro número ao computador. O atual aparece nele, em Configurações › Acesso
        pelo celular. O pareamento e as alterações deste celular continuam.
      </p>
      <input
        className="m-input"
        aria-label="Novo endereço do computador"
        placeholder={status.address ?? undefined}
        autoCapitalize="none"
        autoComplete="off"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
      {error && (
        <p className="m-note m-note--error" role="alert">
          {error}
        </p>
      )}
      <button className="m-button m-button--wide" disabled={status.syncing || typed.trim() === ''}>
        {status.syncing ? 'Sincronizando…' : 'Usar este endereço e sincronizar'}
      </button>
    </form>
  );
};

/**
 * Where this phone looks for the computer, and the way to correct it. The form opens by itself when the computer
 * did not answer, which is when it is needed.
 *
 * @example <AddressCard status={status} onMove={(typed) => workspace.moveTo(typed)} />
 */
export const AddressCard: React.FC<AddressCardProps> = ({ status, onMove }) => {
  const [asked, setAsked] = useState(false);
  const move = (typed: string) => onMove(typed).then(() => setAsked(false));
  return (
    <section className="m-card">
      <h2 className="m-card__label">Endereço do computador</h2>
      <p>{status.address}</p>
      {asked || status.unreachable ? (
        <AddressForm status={status} onMove={move} />
      ) : (
        <button className="m-button m-button--wide" onClick={() => setAsked(true)}>
          Mudar endereço
        </button>
      )}
    </section>
  );
};
