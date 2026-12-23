import React, { createContext, useContext } from 'react';

/** A text someone was writing and had not saved, with the text the page had when they began. */
export interface Draft {
  text: string;
  /** What the saved page said when the draft was written; a different value now means the page changed elsewhere. */
  base: string;
}

/** Where unsaved diary text survives the editor closing or Android dropping the app (Arca decision 8). */
export interface DraftStore {
  read(key: string): Draft | null;
  write(key: string, draft: Draft): void;
  remove(key: string): void;
}

/** Keeps drafts in memory only: for tests that check what gets written. */
export class MemoryDraftStore implements DraftStore {
  private readonly drafts = new Map<string, Draft>();
  read(key: string): Draft | null {
    return this.drafts.get(key) ?? null;
  }
  write(key: string, draft: Draft): void {
    this.drafts.set(key, draft);
  }
  remove(key: string): void {
    this.drafts.delete(key);
  }
}

const isDraft = (value: unknown): value is Draft =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Draft).text === 'string' &&
  typeof (value as Draft).base === 'string';

/**
 * Drafts in the phone's own storage. A full or blocked storage loses the draft, never the typing: errors are swallowed.
 *
 * @example const store = new StorageDraftStore(window.localStorage); store.write('k', { text: 'a', base: '' });
 */
export class StorageDraftStore implements DraftStore {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {}
  read(key: string): Draft | null {
    try {
      const parsed: unknown = JSON.parse(this.storage.getItem(key) ?? 'null');
      return isDraft(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  write(key: string, draft: Draft): void {
    try {
      this.storage.setItem(key, JSON.stringify(draft));
    } catch {
      // Storage full or blocked: the text stays on screen, only the safety copy is missing.
    }
  }
  remove(key: string): void {
    try {
      this.storage.removeItem(key);
    } catch {
      // Nothing to clean up when storage cannot be reached.
    }
  }
}

/** Remembers nothing: what the editor uses with no provider, so one screen's draft never leaks into another's test. */
const NO_DRAFTS: DraftStore = { read: () => null, write: () => undefined, remove: () => undefined };

const DraftStoreContext = createContext<DraftStore>(NO_DRAFTS);

/** The store the diary editor writes its drafts to. */
export const useDraftStore = (): DraftStore => useContext(DraftStoreContext);

export const DraftStoreProvider: React.FC<{ store: DraftStore; children: React.ReactNode }> = ({ store, children }) => (
  <DraftStoreContext.Provider value={store}>{children}</DraftStoreContext.Provider>
);

/** One draft per library, project and page: unpairing starts a new library, and drafts of the old one never show in it. */
export const draftKey = (libraryId: string, projectId: number, date: string): string =>
  `emma.diaryDraft:${libraryId}:${projectId}:${date}`;
