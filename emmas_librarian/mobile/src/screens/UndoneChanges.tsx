import React from 'react';
import { Link } from 'react-router-dom';
import type { UndoneChange } from '../local/libraryState';
import { useWorkspace } from '../session/SessionContext';
import { ChangeLine } from './ChangeLine';

const WHY: { [why in UndoneChange['why']]: string } = {
  refused: 'Recusada no computador.',
  unfit: 'Não pôde ser aplicada: o item mudou ou não existe mais no computador.',
};

/**
 * What the computer did not take and the phone undid, with the text the person wrote, until they put it away.
 *
 * @example <UndoneCard changes={workspace.undoneList()} onDismiss={(ids) => workspace.dismissUndone(ids)} />
 */
export const UndoneCard: React.FC<{ changes: UndoneChange[]; onDismiss: (ids: string[]) => void }> = ({
  changes,
  onDismiss,
}) => {
  if (changes.length === 0) return null;
  return (
    <section className="m-card" aria-labelledby="undone-title">
      <h2 className="m-card__label" id="undone-title">
        Desfeitas no celular ({changes.length})
      </h2>
      <ul className="m-changes">
        {changes.map((change) => (
          <ChangeLine key={change.id} change={change}>
            <p className="m-small">{WHY[change.why]}</p>
            {change.text && <p className="m-changes__text">{change.text}</p>}
          </ChangeLine>
        ))}
      </ul>
      {changes.some((change) => change.text) && (
        <p className="m-small">Para aproveitar um texto, toque e segure nele e copie antes de limpar a lista.</p>
      )}
      <button className="m-button m-button--wide" onClick={() => onDismiss(changes.map((change) => change.id))}>
        Limpar a lista
      </button>
    </section>
  );
};

/** On the first screen: that something was undone, and the way to see what. */
export const UndoneNote: React.FC = () => {
  const { workspace } = useWorkspace();
  const count = workspace?.undoneList().length ?? 0;
  if (count === 0) return null;
  return (
    <Link to="/sync" className="m-undone">
      <span>
        {count === 1 ? '1 alteração sua foi desfeita' : `${count} alterações suas foram desfeitas`} na sincronização.
      </span>
      <b>Ver</b>
    </Link>
  );
};
