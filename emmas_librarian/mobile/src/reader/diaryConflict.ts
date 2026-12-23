/** The same code the desktop uses for this refusal in its own diary (`HistoryRepository`). */
const DIARY_CONFLICT = 'ERR_DIARY_CONFLICT';

/** A diary page of the phone's library is not what the writer last saw: a sync changed it meanwhile. */
export class DiaryConflictError extends Error {
  readonly code = DIARY_CONFLICT;

  constructor(date: string) {
    super(`A página de ${date} foi alterada em outro lugar desde que foi aberta.`);
    this.name = 'DiaryConflictError';
  }
}

/**
 * Whether a save was refused because the page changed meanwhile.
 *
 * @example try { await writer.saveDiaryEntry(1, date, text, seen); } catch (error) { if (isDiaryConflict(error)) reload(); }
 */
export const isDiaryConflict = (error: unknown): boolean =>
  (error as { code?: string } | null)?.code === DIARY_CONFLICT;
