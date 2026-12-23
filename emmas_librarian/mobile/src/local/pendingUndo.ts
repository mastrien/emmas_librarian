import type { SyncOperation } from '../../../core/sync/operations';
import type { SyncedEntity } from '../../../core/sync/syncedTables';
import type { LocalRow, OutboxEntry } from './libraryState';

/**
 * Each waiting change remembers how its row was before it, to go back there if the computer refuses it. These
 * functions keep that memory true when something under it changes: an earlier change is refused, or the computer
 * edits or deletes the row (Arca 454 and 455).
 */

const touches =
  (entity: SyncedEntity, uuid: string) =>
  ({ operation }: OutboxEntry): boolean =>
    operation.entity === entity && operation.uuid === uuid;

/** The changes of the same row made after this one that still wait for an answer of their own. */
export function laterChanges(outbox: OutboxEntry[], entry: OutboxEntry, settled: string[]): OutboxEntry[] {
  const { entity, uuid } = entry.operation;
  return outbox
    .slice(outbox.indexOf(entry) + 1)
    .filter(touches(entity, uuid))
    .filter(({ operation }) => !settled.includes(operation.opId));
}

const writes = ({ kind, fields }: SyncOperation, column: string): boolean =>
  kind === 'update' && fields !== null && column in fields;

/**
 * Takes a refused value out of what the later changes would go back to, up to the first one that wrote the column
 * again. Returns whether one did: the row then keeps saying what that one wrote.
 */
function rebaseColumn(later: OutboxEntry[], column: string, before: LocalRow): boolean {
  for (const { operation, undo } of later) {
    if (undo.action === 'restore') undo.row[column] = before[column];
    if (writes(operation, column)) return true;
  }
  return false;
}

/**
 * Undoes a refused update: each column goes back to how it was before, on the row or, when a later change wrote it
 * again, in what that change goes back to. `current` is undefined when the row is gone from this phone.
 *
 * @example undoUpdate(entry, laterChanges(outbox, entry, refusedIds), library.find(entity, uuid));
 */
export function undoUpdate(entry: OutboxEntry, later: OutboxEntry[], current: LocalRow | undefined): void {
  if (entry.undo.action !== 'restore') return;
  const before = entry.undo.row;
  for (const [column, value] of Object.entries(entry.operation.fields ?? {})) {
    const writtenAgain = rebaseColumn(later, column, before);
    if (!writtenAgain && current?.[column] === value) current[column] = before[column];
  }
}

/**
 * The row is gone for good (the computer refused to create it, or deleted it): refusing a removal that still waits
 * has nothing to bring back.
 *
 * @example forgetRemovedRow(state.outbox, 'project_documents', uuid);
 */
export function forgetRemovedRow(changes: OutboxEntry[], entity: SyncedEntity, uuid: string): void {
  for (const entry of changes.filter(touches(entity, uuid))) {
    if (entry.operation.kind === 'delete') entry.undo = { action: 'remove', entity, uuid };
  }
}

/**
 * A copy of a row the person removed here while the computer has not confirmed it, or undefined. News of that row
 * update what a refusal brings back, instead of showing it again.
 *
 * @example rowRemovedHere(state.outbox, 'project_documents', uuid) // { id: 3, title: 'Edital', … }
 */
export function rowRemovedHere(outbox: OutboxEntry[], entity: SyncedEntity, uuid: string): LocalRow | undefined {
  const removal = outbox.filter(touches(entity, uuid)).find(({ operation }) => operation.kind === 'delete');
  return removal?.undo.action === 'restore' ? { ...removal.undo.row } : undefined;
}
