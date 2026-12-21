import React, { useRef, useState } from 'react';
import type { Article } from '../../../src/types';
import type { ProjectWriter } from '../reader/ProjectReader';
import { ArticleLinkSheet } from './ArticleLinkSheet';
import { articleLink, insertAt } from './articleLink';
import { usePageDraft, type SaveStatus } from './usePageDraft';
import { formatDiaryDay } from './diaryPages';

interface DiaryPageEditorProps {
  projectId: number;
  date: string;
  /** What the page already says, so writing continues it instead of replacing it. */
  current: string;
  writer: ProjectWriter;
  /** What to say after saving: where the page went (the phone, or the computer). */
  savedNote: string;
  isToday: boolean;
  /** Written here and not yet confirmed by the computer. */
  waiting?: boolean;
  onSaved: () => void;
}

interface BarProps {
  status: SaveStatus;
  savedNote: string;
  unsaved: boolean;
  olderPage: boolean;
}

/** What the person most needs to read next to the buttons: how the save went, else that the text is only a draft. */
function barMessage({ status, savedNote, unsaved, olderPage }: BarProps): { text: string; failed: boolean } {
  if (status === 'saved') return { text: savedNote, failed: false };
  if (status === 'failed') return { text: 'Não foi possível salvar. Tente de novo.', failed: true };
  if (unsaved && olderPage)
    return { text: 'Rascunho não salvo · a página mudou desde que você escreveu', failed: false };
  return { text: unsaved ? 'Rascunho não salvo' : '', failed: false };
}

/**
 * The text of one diary page, editable, with the buttons to cite an article and to save.
 *
 * @example <DiaryPageEditor projectId={3} date="2026-11-21" current="" writer={writer} savedNote="Salvo no celular." isToday onSaved={reload} />
 */
export const DiaryPageEditor: React.FC<DiaryPageEditorProps> = (props) => {
  const { projectId, date, current, savedNote, isToday, waiting } = props;
  const draft = usePageDraft(props);
  const { text, status, change, save } = draft;
  const [citing, setCiting] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const cite = (article: Article) => {
    change(insertAt(text, area.current?.selectionStart ?? text.length, articleLink(article)));
    setCiting(false);
  };
  const message = barMessage({
    status,
    savedNote,
    unsaved: draft.unsaved,
    olderPage: draft.restoredFromOlderPage,
  });
  return (
    <section>
      {waiting && <p className="m-diary__status">Escrito no celular · aguardando o computador</p>}
      <textarea
        ref={area}
        className="m-page-text"
        aria-label={isToday ? 'Página de hoje' : `Página de ${formatDiaryDay(date)}`}
        value={text}
        onChange={(event) => change(event.target.value)}
      />
      <div className="m-diary__bar">
        <p className={message.failed ? 'm-diary__result m-diary__result--failed' : 'm-diary__result'} role="status">
          {message.text}
        </p>
        <div className="m-diary__actions">
          <button className="m-button" onClick={() => setCiting(true)}>
            Inserir link de artigo
          </button>
          <button
            className="m-button m-button--primary"
            onClick={save}
            disabled={status === 'saving' || text === current}
          >
            Salvar
          </button>
        </div>
      </div>
      {citing && <ArticleLinkSheet projectId={projectId} onPick={cite} onClose={() => setCiting(false)} />}
    </section>
  );
};
