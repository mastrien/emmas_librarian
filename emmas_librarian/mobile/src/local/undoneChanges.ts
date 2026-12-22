import type { DecidedChange } from '../../../core/sync/PendingChangeStore';
import type { SyncedEntity } from '../../../core/sync/syncedTables';
import { describePending } from './describePending';
import type { LocalLibrary } from './LocalLibrary';
import type { OutboxEntry, UndoneChange } from './libraryState';

/** The column with what the person wrote; the title of a project or an article is already in the label. */
const WRITTEN_COLUMN: { [entity in SyncedEntity]?: string } = {
  project_diary: 'content',
  annotations: 'content_markdown',
  highlights: 'comment',
  project_documents: 'url',
};

function writtenText({ operation }: OutboxEntry): string | null {
  const column = WRITTEN_COLUMN[operation.entity];
  const text = column ? operation.fields?.[column] : null;
  return typeof text === 'string' && text.trim() !== '' ? text : null;
}

/**
 * What the phone is about to undo, in words and with the text that would be lost with it (Arca 453). Several
 * changes of one row make one line, with its latest text. Call it before undoing: the words come from the rows.
 *
 * @example library.undo(refused.map((change) => change.opId), describeUndone(library, refused));
 */
export function describeUndone(library: LocalLibrary, refused: DecidedChange[]): UndoneChange[] {
  const labels = new Map(describePending(library).map((change) => [change.id, change]));
  const decisions = new Map(refused.map((change) => [change.opId, change.status]));
  const byRow = new Map<string, UndoneChange>();
  for (const entry of library.state.outbox) {
    const { opId, uuid } = entry.operation;
    const label = labels.get(opId);
    const status = decisions.get(opId);
    if (!label || !status) continue;
    const text = writtenText(entry) ?? byRow.get(uuid)?.text ?? null;
    byRow.set(uuid, { ...label, text, why: status === 'rejected' ? 'refused' : 'unfit' });
  }
  return [...byRow.values()];
}
