import React, { useRef, useState } from 'react';
import type { Article } from '../../../src/types';
import type { ProjectWriter } from '../reader/ProjectReader';
import { ArticleLinkSheet } from './ArticleLinkSheet';
import { articleLink, insertAt } from './articleLink';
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

type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

/** The text of the page and what happened to the last save; typing forgets the outcome. */
function usePageDraft({ projectId, date, current, writer, onSaved }: DiaryPageEditorProps) {
  const [text, setText] = useState(current);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const change = (next: string) => {
    setText(next);
    setStatus('idle');
  };
  const save = async () => {
    setStatus('saving');
    try {
      await writer.saveDiaryEntry(projectId, date, text);
      setStatus('saved');
      onSaved();
    } catch {
      setStatus('failed');
    }
  };
  return { text, status, change, save };
}

const PageStatus: React.FC<{ waiting?: boolean; status: SaveStatus; savedNote: string }> = (props) => (
  <p className="m-diary__status">
    <span>{props.waiting && 'Escrito no celular · aguardando o computador'}</span>
    <span role="status">
      {props.status === 'saved' && props.savedNote}
      {props.status === 'failed' && 'Não foi possível salvar. Tente de novo.'}
    </span>
  </p>
);

/**
 * The text of one diary page, editable, with the buttons to cite an article and to save.
 *
 * @example <DiaryPageEditor projectId={3} date="2026-11-21" current="" writer={writer} savedNote="Salvo no celular." isToday onSaved={reload} />
 */
export const DiaryPageEditor: React.FC<DiaryPageEditorProps> = (props) => {
  const { projectId, date, current, savedNote, isToday, waiting } = props;
  const { text, status, change, save } = usePageDraft(props);
  const [citing, setCiting] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const cite = (article: Article) => {
    change(insertAt(text, area.current?.selectionStart ?? text.length, articleLink(article)));
    setCiting(false);
  };
  return (
    <section>
      <PageStatus waiting={waiting} status={status} savedNote={savedNote} />
      <textarea
        ref={area}
        className="m-page-text"
        aria-label={isToday ? 'Página de hoje' : `Página de ${formatDiaryDay(date)}`}
        value={text}
        onChange={(event) => change(event.target.value)}
      />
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
      {citing && <ArticleLinkSheet projectId={projectId} onPick={cite} onClose={() => setCiting(false)} />}
    </section>
  );
};
