import React from 'react';
import { Link } from 'react-router-dom';
import { Pencil, RefreshCw, RotateCcw } from 'lucide-react';
import type { SearchHistoryItem } from '../../../types';
import { restoreSearch } from '../../../pages/Search/searchQueries';
import { useDialogs } from '../../common/dialogs/DialogProvider';
import { undoTexts } from './undoTexts';
import './searchHistory.css';

// Only database searches can be rebuilt; imports and manual additions have no query to reuse.
export const SearchFromLinks: React.FC<{ projectId: number; item: SearchHistoryItem }> = ({ projectId, item }) =>
  restoreSearch(item) ? (
    <>
      <Link
        to={`/projects/${projectId}/search?from=${item.id}&rerun=1`}
        title="Rodar esta busca de novo, olhando o que saiu depois dela"
        className="history-link"
      >
        <RefreshCw size={12} /> Rodar de novo
      </Link>
      <Link
        to={`/projects/${projectId}/search?from=${item.id}`}
        title="Abrir o construtor de busca com esta query"
        className="history-link"
      >
        <Pencil size={12} /> Nova busca a partir desta
      </Link>
    </>
  ) : null;

export const UndoButton: React.FC<{ item: SearchHistoryItem; onRevertSearch: (searchId: number) => void }> = (
  props,
) => {
  const { confirm } = useDialogs();
  const texts = undoTexts(props.item);
  const ask = async () => {
    const message = texts.confirm;
    if (await confirm({ title: texts.label, message, confirmLabel: texts.label, danger: true })) {
      props.onRevertSearch(props.item.id);
    }
  };
  return (
    <button onClick={() => void ask()} title={texts.title} className="history-undo">
      <RotateCcw size={12} /> {texts.label}
    </button>
  );
};
