import type { ChangeKind } from '../../../core/sync/ChangeLog';
import type { RowFields, SyncOperation } from '../../../core/sync/operations';
import { syncedTable, type SyncedEntity } from '../../../core/sync/syncedTables';
import {
  emptyState,
  type LibraryState,
  type LocalRow,
  type OutboxEntry,
  type UndoneChange,
  type UndoStep,
} from './libraryState';
import { forgetRemovedRow, laterChanges, rowRemovedHere, undoUpdate } from './pendingUndo';
import { findByUuid, originOf } from './rowTree';
import { mergeIntoUnsentAnswer } from './unsentChanges';

/** What the library needs from the outside, so tests can fix the time and the ids. */
export interface LibraryClock {
  now(): string;
  newUuid(): string;
}

/** Rows of these tables go to the trash (`deleted_at`) on the computer instead of vanishing. */
const SOFT_DELETE: readonly SyncedEntity[] = ['projects', 'articles', 'annotations'];

/** The computer keeps one row for each combination of these columns: one page a day, one answer a category. */
const ONE_ROW_FOR: { [entity in SyncedEntity]?: readonly string[] } = {
  project_diary: ['project_id', 'entry_date'],
  sync_category_answers: ['article_id', 'category_id'],
};

function wireFields(row: LocalRow): RowFields {
  const { id: _id, uuid: _uuid, ...fields } = row;
  return fields;
}

/** The part of a patch that is not already what the row says. */
function changedColumns(row: LocalRow, patch: RowFields): RowFields {
  return Object.fromEntries(Object.entries(patch).filter(([column, value]) => row[column] !== value));
}

/**
 * The phone's copy of the library and the rules for changing it (plan 2026-11-21).
 *
 * - Changes from the computer are applied as they come (`applyRemote`).
 * - A change the user makes on a project that came from the computer is also queued in the outbox; the computer
 *   decides (dry run), and `undo` puts the row back when it says no.
 * - A project made on the phone ("own") is never queued: it exists only here.
 *
 * Usage:
 *   const library = new LocalLibrary(state, clock, () => storage.save(state));
 *   const diary = library.create('project_diary', { project_id: projectUuid, entry_date: '2026-11-21', content: 'x' });
 */
export class LocalLibrary {
  constructor(
    public readonly state: LibraryState,
    private readonly clock: LibraryClock,
    private readonly onChange: () => void = () => undefined,
  ) {}

  public static empty(deviceId: string, clock: LibraryClock): LocalLibrary {
    return new LocalLibrary(emptyState(deviceId), clock);
  }

  public rows(entity: SyncedEntity): LocalRow[] {
    return this.state.rows[entity];
  }

  public find(entity: SyncedEntity, uuid: string): LocalRow | undefined {
    return findByUuid(this.state, entity, uuid);
  }

  /** Saved with the library, so the app still says when the last exchange was after it is closed. */
  public recordSync(at: string): void {
    this.state.lastSyncAt = at;
    this.onChange();
  }

  /** A project that lives only on this phone. */
  public createOwnProject(name: string): LocalRow {
    const row = this.insertRow('projects', { name, created_at: this.clock.now(), deleted_at: null });
    this.state.origins[row.uuid] = 'own';
    this.onChange();
    return row;
  }

  public create(entity: SyncedEntity, fields: RowFields): LocalRow {
    const row = this.insertRow(entity, fields);
    this.queue(entity, row, 'insert', { action: 'remove', entity, uuid: row.uuid });
    this.onChange();
    return row;
  }

  public update(entity: SyncedEntity, uuid: string, patch: RowFields): LocalRow {
    const row = this.require(entity, uuid);
    const changed = changedColumns(row, patch);
    if (Object.keys(changed).length === 0) return row;
    const before = { ...row };
    Object.assign(row, changed);
    if (mergeIntoUnsentAnswer(this.state, row, changed)) {
      this.onChange();
      return row;
    }
    // Only what changed travels: a whole row would overwrite what the computer edited meanwhile (#211).
    this.queue(entity, row, 'update', { action: 'restore', entity, row: before }, changed);
    this.onChange();
    return row;
  }

  /** A change that stays on this phone, for notes such as when a link was opened: nothing to review (#211). */
  public touch(entity: SyncedEntity, uuid: string, patch: RowFields): void {
    Object.assign(this.require(entity, uuid), patch);
    this.onChange();
  }

  public remove(entity: SyncedEntity, uuid: string): void {
    const row = this.require(entity, uuid);
    const before = { ...row };
    if (SOFT_DELETE.includes(entity)) row.deleted_at = this.clock.now();
    else this.dropRow(entity, uuid);
    this.queue(entity, before, 'delete', { action: 'restore', entity, row: before });
    this.onChange();
  }

  /** What to send to the computer: everything it has not decided on yet. Sending again is harmless (same opIds). */
  public pendingOperations(): SyncOperation[] {
    return this.state.outbox.map((entry) => entry.operation);
  }

  /** From here on the computer may have these as they are: a new edit needs a change of its own. */
  public markSent(): void {
    for (const entry of this.state.outbox) delete entry.unsent;
    this.onChange();
  }

  public hasPending(): boolean {
    return this.state.outbox.length > 0;
  }

  /** The computer applied these: nothing to undo, nothing more to send. */
  public confirm(opIds: string[]): void {
    for (const { operation } of this.state.outbox) {
      if (opIds.includes(operation.opId)) this.dropRowsReplacedBy(operation);
    }
    this.settle(opIds);
  }

  /**
   * When both devices wrote the same new day, the phone holds two pages. Accepting the phone's makes the computer
   * call its own page by the phone's uuid, and nothing would ever say the other uuid is gone (#250). Only for a new
   * page: an accepted edit says nothing about another page of that day still waiting for its own answer. The same
   * goes for the answer of an article in a category.
   */
  private dropRowsReplacedBy({ entity, kind, uuid }: SyncOperation): void {
    const pair = ONE_ROW_FOR[entity];
    const accepted = this.find(entity, uuid);
    if (kind !== 'insert' || !pair || !accepted) return;
    this.state.rows[entity] = this.state.rows[entity].filter(
      (row) => row === accepted || pair.some((column) => row[column] !== accepted[column]),
    );
  }

  private settle(opIds: string[]): void {
    this.state.outbox = this.state.outbox.filter((entry) => !opIds.includes(entry.operation.opId));
    this.state.processed.push(...opIds);
    this.onChange();
  }

  /**
   * The computer refused these: put the rows back, newest change first so each step undoes the right state.
   * `lost` says, once it is undone, what to tell the person; it is saved in the same write (`watchUndone`).
   */
  public undo(opIds: string[], lost: () => UndoneChange[] = () => []): void {
    const chosen = this.state.outbox.filter((entry) => opIds.includes(entry.operation.opId)).reverse();
    for (const entry of chosen) this.revert(entry, laterChanges(this.state.outbox, entry, opIds));
    this.state.undone = [...(this.state.undone ?? []), ...lost()];
    this.settle(opIds);
  }

  /** The person has seen these; one a running sync added meanwhile stays, for they have not seen it. */
  public dismissUndone(ids: string[]): void {
    this.state.undone = (this.state.undone ?? []).filter((change) => !ids.includes(change.id));
    this.onChange();
  }

  /** The decisions already processed, handed over once to be told to the computer. */
  public takeProcessed(): string[] {
    return [...this.state.processed];
  }

  public forgetProcessed(opIds: string[]): void {
    this.state.processed = this.state.processed.filter((id) => !opIds.includes(id));
    this.onChange();
  }

  /** Applies changes that came from the computer. They are never queued back. */
  public applyRemote(operations: SyncOperation[]): void {
    for (const operation of operations) this.applyOne(operation);
    this.onChange();
  }

  public setCursor(cursor: number): void {
    this.state.cursor = cursor;
    this.onChange();
  }

  private applyOne(operation: SyncOperation): void {
    const { entity, uuid, fields } = operation;
    if (operation.kind === 'delete') {
      this.dropRow(entity, uuid);
      forgetRemovedRow(this.state.outbox, entity, uuid);
      return;
    }
    // A row removed here stays off the screen: only what a refusal would bring back is updated.
    const known = this.find(entity, uuid) ?? rowRemovedHere(this.state.outbox, entity, uuid);
    if (!known) {
      this.insertRow(entity, fields ?? {}, uuid);
      return;
    }
    Object.assign(known, fields);
    this.replayPending(entity, known);
  }

  private dropRow(entity: SyncedEntity, uuid: string): void {
    this.state.rows[entity] = this.state.rows[entity].filter((row) => row.uuid !== uuid);
  }

  /**
   * Puts the changes still waiting back on top of what the computer just sent, and makes that the state a
   * refusal returns to.
   */
  private replayPending(entity: SyncedEntity, row: LocalRow): void {
    for (const entry of this.state.outbox) {
      const { operation } = entry;
      if (operation.entity !== entity || operation.uuid !== row.uuid || operation.kind === 'insert') continue;
      entry.undo = { action: 'restore', entity, row: { ...row } };
      if (operation.kind === 'update') Object.assign(row, operation.fields);
      else row.deleted_at = operation.changedAt;
    }
  }

  private insertRow(entity: SyncedEntity, fields: RowFields, uuid = this.clock.newUuid()): LocalRow {
    syncedTable(entity);
    const id = this.state.nextId[entity];
    this.state.nextId[entity] = id + 1;
    const row: LocalRow = { ...fields, id, uuid };
    this.state.rows[entity].push(row);
    return row;
  }

  private queue(entity: SyncedEntity, row: LocalRow, kind: ChangeKind, undo: UndoStep, changed?: RowFields): void {
    if (originOf(this.state, entity, row) === 'own') return;
    const fields = kind === 'delete' ? null : (changed ?? wireFields(row));
    const operation: SyncOperation = {
      opId: this.clock.newUuid(),
      deviceId: this.state.deviceId,
      entity,
      uuid: row.uuid,
      kind,
      fields,
      changedAt: this.clock.now(),
    };
    const entry: OutboxEntry = { operation, undo, unsent: true };
    this.state.outbox.push(entry);
  }

  private revert(entry: OutboxEntry, later: OutboxEntry[]): void {
    const { operation, undo: step } = entry;
    if (step.action === 'remove') {
      this.dropRow(step.entity, step.uuid);
      forgetRemovedRow(later, step.entity, step.uuid);
      return;
    }
    const current = this.find(step.entity, step.row.uuid);
    // An edit of a row that is gone since has nothing to show again, only what a later change goes back to.
    if (operation.kind === 'update') undoUpdate(entry, later, current);
    else if (current) Object.assign(current, step.row);
    else this.state.rows[step.entity].push({ ...step.row });
  }

  private require(entity: SyncedEntity, uuid: string): LocalRow {
    const row = this.find(entity, uuid);
    if (row) return row;
    throw new Error(`No ${entity} row with uuid "${uuid}" on this phone`);
  }
}
