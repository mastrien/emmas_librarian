import type { RowFields } from '../../../core/sync/operations';
import type { LibraryState, LocalRow, OutboxEntry } from './libraryState';

/** The columns an answer is written in; the others say what it is about. */
const ANSWER_COLUMNS = ['value', 'option_ids'];

const isEmptyAnswer = (fields: RowFields | null): boolean =>
  ANSWER_COLUMNS.every((column) => (fields?.[column] ?? null) === null);

/** The columns of an update that would still change something, compared with the row as it was before it. */
function stillChanged({ operation, undo }: OutboxEntry): RowFields {
  const before = undo.action === 'restore' ? undo.row : undefined;
  return Object.fromEntries(
    Object.entries(operation.fields ?? {}).filter(([column, value]) => (before?.[column] ?? null) !== value),
  );
}

/**
 * Adds a new choice in a category to the last change of the same answer, when the computer has not been told of it:
 * ticking three options is one thing to confirm, not three. Ticking and unticking leaves nothing to confirm.
 * Returns false when there is no such change, and the choice needs one of its own.
 *
 * @example if (mergeIntoUnsentAnswer(state, row, { option_ids: 'o1,o2' })) return row;
 */
export function mergeIntoUnsentAnswer(state: LibraryState, row: LocalRow, changed: RowFields): boolean {
  const last = state.outbox.filter(({ operation }) => operation.uuid === row.uuid).pop();
  if (!last?.unsent || last.operation.entity !== 'sync_category_answers') return false;
  last.operation = { ...last.operation, fields: { ...last.operation.fields, ...changed } };
  if (last.operation.kind === 'update') {
    last.operation.fields = stillChanged(last);
    if (Object.keys(last.operation.fields).length === 0) drop(state, last);
  } else if (isEmptyAnswer(last.operation.fields)) {
    drop(state, last);
    state.rows.sync_category_answers = state.rows.sync_category_answers.filter(({ uuid }) => uuid !== row.uuid);
  }
  return true;
}

function drop(state: LibraryState, entry: OutboxEntry): void {
  state.outbox = state.outbox.filter((candidate) => candidate !== entry);
}
