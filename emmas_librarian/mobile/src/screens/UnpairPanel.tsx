import React, { useState } from 'react';
import type { LocalWorkspace } from '../local/LocalWorkspace';

/** Asks before forgetting the pairing, and says what that would lose. */
export const UnpairPanel: React.FC<{ workspace: LocalWorkspace }> = ({ workspace }) => {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button className="m-button m-button--danger m-button--wide" onClick={() => setConfirming(true)}>
        Desparear e apagar os dados deste celular
      </button>
    );
  }
  const losses = workspace.lossesOnUnpair();
  return (
    <div role="alertdialog" aria-label="Desparear">
      <p>
        Desparear apaga a cópia da biblioteca neste celular, inclusive {losses.pendingChanges} alteração(ões) ainda não
        aplicadas no computador e {losses.ownProjects} projeto(s) só do celular.
      </p>
      <button className="m-button" onClick={() => setConfirming(false)}>
        Cancelar
      </button>
      <button
        className="m-button m-button--danger"
        onClick={() => void workspace.unpair().then(() => setConfirming(false))}
      >
        Desparear e apagar
      </button>
    </div>
  );
};
