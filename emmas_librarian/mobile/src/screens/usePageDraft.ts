import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProjectWriter } from '../reader/ProjectReader';
import { useReader } from '../session/SessionContext';
import { draftKey, useDraftStore } from '../session/DraftStore';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

/** Typing is copied to storage this long after the last key, so each letter does not write. */
export const DRAFT_DELAY_MS = 400;

interface PageDraftInput {
  projectId: number;
  date: string;
  /** What the page already says, so writing continues it instead of replacing it. */
  current: string;
  writer: ProjectWriter;
  onSaved: () => void;
}

/**
 * The text of a diary page and what happened to the last save. Unsaved text is also kept on the phone (a draft) and
 * comes back when the page is opened again, because Android may drop the app, or a stray tap may leave the page
 * (Arca decision 8). Saving, or writing the page back to what it was, discards the draft.
 *
 * @example const { text, status, restoredFromOlderPage, unsaved, change, save } = usePageDraft(input);
 */
export function usePageDraft({ projectId, date, current, writer, onSaved }: PageDraftInput) {
  const store = useDraftStore();
  const reader = useReader();
  const key = draftKey(reader.libraryId ?? reader.source, projectId, date);
  const [kept] = useState(() => store.read(key));
  const restored = kept !== null && kept.text !== current;
  const [text, setText] = useState(restored ? kept.text : current);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [restoredFromOlderPage, setOlder] = useState(restored && kept.base !== current);
  // `base` is the page text a restored draft was written against, kept until the person edits it.
  const latest = useRef({ text, current, saved: null as string | null, base: restored ? kept.base : null });
  // Before the effects below, so the copy they make is of the text on screen (a ref is not written during render).
  useEffect(() => {
    latest.current.text = text;
    latest.current.current = current;
  }, [text, current]);
  const keep = useCallback(() => {
    const { text: now, current: page, saved, base } = latest.current;
    if (now === page || now === saved) store.remove(key);
    else store.write(key, { text: now, base: base ?? page });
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
    latest.current.base = null;
    setText(next);
    setStatus('idle');
    setOlder(false);
  };
  const save = async () => {
    setStatus('saving');
    const sent = text;
    try {
      await writer.saveDiaryEntry(projectId, date, sent);
      latest.current.saved = sent;
      onSaved();
      // Typing went on while the save was under way: what was sent is safe, the rest is still only a draft.
      if (latest.current.text === sent) {
        store.remove(key);
        setStatus('saved');
      } else {
        setStatus('idle');
        keep();
      }
    } catch {
      setStatus('failed');
    }
  };
  return { text, status, change, save, restoredFromOlderPage, unsaved: text !== current && status !== 'saved' };
}
