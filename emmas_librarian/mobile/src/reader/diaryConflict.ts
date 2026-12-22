/** The code the desktop answers when a diary page is not what the writer last saw (`HistoryRepository`). */
const DIARY_CONFLICT = 'ERR_DIARY_CONFLICT';

/** The same refusal, for a page of the phone's own library. */
export class DiaryConflictError extends Error {
  readonly code = DIARY_CONFLICT;

  constructor(date: string) {
    super(`A página de ${date} foi alterada em outro lugar desde que foi aberta.`);
    this.name = 'DiaryConflictError';
  }
}

/**
 * Whether a save was refused because the page changed meanwhile, on the phone or on the desktop.
 *
 * @example try { await writer.saveDiaryEntry(1, date, text, seen); } catch (error) { if (isDiaryConflict(error)) reload(); }
 */
export const isDiaryConflict = (error: unknown): boolean =>
  (error as { code?: string } | null)?.code === DIARY_CONFLICT;
