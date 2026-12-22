import { useCallback, useEffect, useRef, useState } from 'react';
import { isDiaryConflict } from '../reader/diaryConflict';
import type { ProjectWriter } from '../reader/ProjectReader';
import { useReader } from '../session/SessionContext';
import { draftKey, useDraftStore } from '../session/DraftStore';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

/** Typing is copied to storage this long after the last key, so each letter does not write. */
export const DRAFT_DELAY_MS = 400;

/** The text of the last save, and what the page said when it was sent. */
interface SentPage {
  text: string;
  from: string;
}

interface PageDraftInput {
  projectId: number;
  date: string;
  /** What the page already says, so writing continues it instead of replacing it. */
  current: string;
  writer: ProjectWriter;
  onSaved: () => void;
}

/**
 * The text of a diary page and what happened to the last save. Until the person types, the text on screen is the
 * page itself, so a newer page that a sync brings in shows up (Save would otherwise overwrite it with the old one,
 * issue #242). Once they type, their text stays, and if the page then differs from the one they started from, the
 * bar says so. Unsaved text is also kept on the phone (a draft) and comes back when the page is opened again,
 * because Android may drop the app, or a stray tap may leave the page (Arca decision 8). Saving, or writing the page
 * back to what it was, discards the draft. Once the page shows what was saved, the field follows the page again; if
 * some other page arrives instead, the saved text stays, as unsaved, with the warning (issue #244). A save over a
 * page that changed out of sight is refused by the library: the page is read again and the warning shows (#250).
 *
 * @example const { text, status, pageChanged, unsaved, change, save } = usePageDraft(input);
 */
export function usePageDraft({ projectId, date, current, writer, onSaved }: PageDraftInput) {
  const store = useDraftStore();
  const reader = useReader();
  const key = draftKey(reader.libraryId ?? reader.source, projectId, date);
  const [kept] = useState(() => store.read(key));
  const restored = kept !== null && kept.text !== current;
  // What the person wrote, or null while they have not: then the page itself is shown.
  const [typed, setTyped] = useState<string | null>(restored ? kept.text : null);
  // The page text that `typed` was written against.
  const [base, setBase] = useState<string | null>(restored ? kept.base : null);
  const text = typed ?? current;
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [sent, setSent] = useState<SentPage | null>(null);
  if (sent && typed === sent.text && current === sent.text) {
    setTyped(null);
    setBase(null);
  }
  // `written`: the last text sent, until the page on screen is read again; the page already says that by then.
  const latest = useRef({
    text,
    current,
    saved: null as SentPage | null,
    written: null as SentPage | null,
    base,
  });
  // Before the effects below, so the copy they make is of the text on screen (a ref is not written during render).
  useEffect(() => {
    latest.current.text = text;
    latest.current.current = current;
    latest.current.base = base;
    if (latest.current.written?.from !== current) latest.current.written = null;
  }, [text, current, base]);
  const keep = useCallback(() => {
    const { text: now, current: page, saved, base: from } = latest.current;
    // What was saved needs no copy only while the page is still the one it was written over.
    if (now === page || (now === saved?.text && page === saved.from)) store.remove(key);
    else store.write(key, { text: now, base: from ?? page });
  }, [store, key]);
  useEffect(() => {
    const timer = setTimeout(keep, DRAFT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, keep]);
  useEffect(() => {
    const leaving = () => document.visibilityState === 'hidden' && keep();
    document.addEventListener('visibilitychange', leaving);
    window.addEventListener('pagehide', keep);
    return () => {
      document.removeEventListener('visibilitychange', leaving);
      window.removeEventListener('pagehide', keep);
      keep();
    };
  }, [keep]);
  const change = (next: string) => {
    setTyped(next);
    setBase((from) => from ?? current);
    setStatus('idle');
    setSent(null);
    latest.current.saved = null;
  };
  const save = async () => {
    setStatus('saving');
    const saving = { text, from: current };
    const before = latest.current.written;
    latest.current.written = saving;
    try {
      await writer.saveDiaryEntry(projectId, date, saving.text, before?.text ?? current);
      latest.current.saved = saving;
      setSent(saving);
      setBase(saving.text);
      onSaved();
      // Typing went on while the save was under way: what was sent is safe, the rest is still only a draft.
      if (latest.current.text === saving.text) {
        store.remove(key);
        setStatus('saved');
      } else {
        setStatus('idle');
        keep();
      }
    } catch (error) {
      const conflict = isDiaryConflict(error);
      latest.current.written = conflict ? null : before;
      if (conflict) onSaved();
      setStatus(conflict ? 'idle' : 'failed');
    }
  };
  // "Saved" stops being true when the page becomes something else than what was sent (or, before it reloads, than
  // what it was).
  const moved = sent !== null && current !== sent.text && (typed === null || current !== sent.from);
  const shown: SaveStatus = status === 'saved' && moved ? 'idle' : status;
  const unsaved = text !== current && shown !== 'saved';
  const pageChanged = typed !== null && base !== null && base !== current;
  return { text, status: shown, change, save, unsaved, pageChanged };
}
