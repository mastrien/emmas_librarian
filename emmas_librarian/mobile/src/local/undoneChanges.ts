import type { DecidedChange } from '../../../core/sync/PendingChangeStore';
import type { SyncedEntity } from '../../../core/sync/syncedTables';
import { describeChange } from './describePending';
import { answerText } from './localCategories';
import type { LocalLibrary } from './LocalLibrary';
import type { LocalRow, OutboxEntry, UndoneChange } from './libraryState';

/** The column with the text of a row; the title of a project or an article is already in the label. */
const TEXT_COLUMN: { [entity in SyncedEntity]?: string } = {
  project_diary: 'content',
  annotations: 'content_markdown',
  highlights: 'content_text',
  project_documents: 'url',
};

/** Pointers the app keeps between a mark and its note; the person never wrote them. */
const INTERNAL_COLUMNS = ['annotation_id', 'highlight_id'];

const isVisible = (column: string): boolean => !INTERNAL_COLUMNS.includes(column);

type Fields = OutboxEntry['operation']['fields'] | LocalRow | undefined;

function textIn(library: LocalLibrary, entity: SyncedEntity, fields: Fields, row: LocalRow | undefined): string | null {
  if (entity === 'sync_category_answers')
    return fields ? answerText(library, String((row ?? fields).category_id), fields) : null;
  const column = TEXT_COLUMN[entity];
  const text = column ? fields?.[column] : null;
  return typeof text === 'string' && text.trim() !== '' ? text : null;
}

const differs = (before: LocalRow, after: LocalRow): boolean =>
  Object.keys({ ...before, ...after }).some((column) => isVisible(column) && before[column] !== after[column]);

/** One row with refused changes: every change of it that was waiting, and how it stood before the undoing. */
interface WatchedRow {
  entries: OutboxEntry[];
  refused: OutboxEntry[];
  before: LocalRow | undefined;
  notice: Omit<UndoneChange, 'text'>;
}

function watchRow(library: LocalLibrary, entries: OutboxEntry[], decided: DecidedChange[]): WatchedRow {
  const byId = new Map(decided.map((change) => [change.opId, change.status]));
  const refused = entries.filter(({ operation }) => byId.has(operation.opId));
  const { entity, uuid } = refused[0].operation;
  const found = library.find(entity, uuid);
  const before = found && { ...found };
  // Losing a row the phone made is what matters to the person, whatever they changed in it afterwards.
  const made = refused.find(({ operation }) => operation.kind === 'insert');
  const told =
    made && before ? { ...made, operation: { ...made.operation, fields: before } } : refused[refused.length - 1];
  const byThePerson = refused.some(({ operation }) => byId.get(operation.opId) === 'rejected');
  return {
    entries,
    refused,
    before,
    notice: { ...describeChange(library, told), why: byThePerson ? 'refused' : 'unfit' },
  };
}

/** Whether the person lost something they can see; a change overtaken by a later one that stands did not. */
function lostSomething({ entries, refused, before }: WatchedRow, after: LocalRow | undefined): boolean {
  if (before && after) return differs(before, after);
  if (before || after) return true;
  // Gone before and after: the computer deleted it with their text in it, unless they deleted it themselves or
  // were already told, when another change of the same row was decided.
  if (entries.some((entry) => entry.told || entry.operation.kind === 'delete')) return false;
  return refused.some(({ operation }) => Object.keys(operation.fields ?? {}).some(isVisible));
}

/** The last text the person wrote in the row, also in a change that still waits, unless the row still says it. */
function lostText(library: LocalLibrary, { entries, before }: WatchedRow, after: LocalRow | undefined): string | null {
  const { entity } = entries[0].operation;
  const written = entries
    .map(({ operation }) => textIn(library, entity, operation.fields, before))
    .filter((text) => text !== null);
  const text = written[written.length - 1] ?? null;
  return text === textIn(library, entity, after, after) ? null : text;
}

/**
 * Watches the rows whose changes are about to be undone, and answers afterwards what the person lost, in words and
 * with their text (Arca 453): one line for each row that really changed, none for a change that made no difference.
 * `waiting` is the outbox before the accepted changes left it.
 *
 * @example library.undo(ids, watchUndone(library, refused, waiting));
 */
export function watchUndone(
  library: LocalLibrary,
  refused: DecidedChange[],
  waiting: OutboxEntry[],
): () => UndoneChange[] {
  const uuids = new Set(
    waiting
      .filter(({ operation }) => refused.some((change) => change.opId === operation.opId))
      .map(({ operation }) => operation.uuid),
  );
  const rows = [...uuids].map((uuid) =>
    watchRow(
      library,
      waiting.filter(({ operation }) => operation.uuid === uuid),
      refused,
    ),
  );
  return () =>
    rows.flatMap((row) => {
      const { entity, uuid } = row.refused[0].operation;
      const after = library.find(entity, uuid);
      if (!lostSomething(row, after)) return [];
      const notice = { ...row.notice, text: lostText(library, row, after) };
      if (!after) for (const entry of row.entries) entry.told = true;
      return [notice];
    });
}
