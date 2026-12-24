import type Database from 'better-sqlite3';
import { answerIdOf, answerTarget } from './answerOperations';
import { AnswerReviewer, type AnswerReview } from './answerReview';
import type { ChangeLog } from './ChangeLog';
import { diaryPageOfDay } from './diaryPageOfDay';
import { OperationApplier, type ApplyOutcome } from './OperationApplier';
import { parseOperation } from './operationParsing';
import type { RowFields, SyncOperation } from './operations';
import type { RowExporter } from './RowExporter';

export type PendingStatus = 'pending' | 'applied' | 'rejected' | 'skipped';

/** A staged phone change with the row as it is now on this computer, for the review screen. */
export interface PendingChange {
  operation: SyncOperation;
  /**
   * The row today on this computer, or null when there is none. For a new diary page or a new answer, the one that
   * day or that article already has here: accepting takes its place.
   */
  current: RowFields | null;
  /** For a change to a row that does not exist here yet: the pending addition it follows, to name it by. */
  addition: RowFields | null;
  /** An answer in a category, in words; null for any other change. */
  answer: AnswerReview | null;
}

/** What happened to a change the phone sent; the phone undoes the ones that were not applied. */
export interface DecidedChange {
  opId: string;
  status: Exclude<PendingStatus, 'pending'>;
  reason: string | null;
}

interface PendingRow {
  seq: number;
  op_id: string;
  device_id: string;
  entity: SyncOperation['entity'];
  uuid: string;
  kind: SyncOperation['kind'];
  fields_json: string | null;
  changed_at: string;
}

/**
 * The dry run: changes a phone made to a synced project wait here until the user confirms them on the computer
 * (plan 2026-11-21). Staging is idempotent by `opId`, applying is all-or-nothing per call, and a rejected change
 * is reported back so the phone undoes it.
 *
 * Usage:
 *   const store = new PendingChangeStore(db, log, exporter);
 *   store.stage(phoneOperations);
 *   store.apply(store.listPending().map((change) => change.operation.opId));
 */
export class PendingChangeStore {
  private readonly applier: OperationApplier;
  private readonly reviewer: AnswerReviewer;

  constructor(
    private readonly db: Database.Database,
    private readonly log: ChangeLog,
    private readonly exporter: RowExporter,
  ) {
    this.applier = new OperationApplier(db, log);
    this.reviewer = new AnswerReviewer(db, log);
  }

  /** Validates and stores operations; returns how many were new (a repeated opId is ignored). */
  public stage(rawOperations: unknown[]): number {
    const operations = rawOperations.map((raw) => parseOperation(this.db, raw));
    const insert = this.db.prepare(
      `INSERT OR IGNORE INTO sync_pending_ops (op_id, device_id, entity, uuid, kind, fields_json, changed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    return this.db.transaction(() => operations.reduce((added, op) => added + insert.run(...rowOf(op)).changes, 0))();
  }

  public listPending(): PendingChange[] {
    const operations = this.rowsWithStatus('pending').map(toOperation);
    const added = new Map(operations.filter((op) => op.kind === 'insert').map((op) => [op.uuid, op.fields]));
    return operations.map((operation) => ({
      operation,
      current: this.currentRowOf(operation),
      addition: operation.kind === 'insert' ? null : (added.get(operation.uuid) ?? null),
      answer: this.reviewer.review(operation, added),
    }));
  }

  /**
   * Applies the chosen changes in the order they were staged, all inside one transaction. A change that no
   * longer fits (its row is gone, its parent is unknown) is marked skipped and does not stop the others.
   */
  public apply(opIds: string[]): DecidedChange[] {
    const chosen = this.rowsWithStatus('pending').filter((row) => opIds.includes(row.op_id));
    return this.db.transaction(() => this.log.whileApplying(() => chosen.map((row) => this.applyOne(row))))();
  }

  /** Marks the chosen changes as rejected; the library is untouched. */
  public reject(opIds: string[]): DecidedChange[] {
    const mark = this.db.prepare(
      "UPDATE sync_pending_ops SET status = 'rejected' WHERE op_id = ? AND status = 'pending'",
    );
    return this.db.transaction(() =>
      opIds
        .filter((opId) => mark.run(opId).changes > 0)
        .map((opId) => ({ opId, status: 'rejected' as const, reason: null })),
    )();
  }

  /** Everything already decided for a device, for the next sync to tell the phone. */
  public decidedFor(deviceId: string): DecidedChange[] {
    const rows = this.db
      .prepare(
        "SELECT op_id, status, skip_reason FROM sync_pending_ops WHERE device_id = ? AND status != 'pending' ORDER BY seq",
      )
      .all(deviceId) as { op_id: string; status: DecidedChange['status']; skip_reason: string | null }[];
    return rows.map((row) => ({ opId: row.op_id, status: row.status, reason: row.skip_reason }));
  }

  /** Forgets decided changes the phone confirmed it processed, so the next sync does not repeat them. */
  public acknowledge(opIds: string[]): number {
    const drop = this.db.prepare("DELETE FROM sync_pending_ops WHERE op_id = ? AND status != 'pending'");
    return this.db.transaction(() => opIds.reduce((removed, opId) => removed + drop.run(opId).changes, 0))();
  }

  private applyOne(row: PendingRow): DecidedChange {
    const operation = toOperation(row);
    const outcome: ApplyOutcome = this.applier.apply(operation);
    if (outcome.status === 'applied') this.settleOvertaken(row, Object.keys(operation.fields ?? {}));
    const status = outcome.status;
    const reason = outcome.status === 'skipped' ? outcome.reason : null;
    this.db
      .prepare('UPDATE sync_pending_ops SET status = ?, skip_reason = ? WHERE op_id = ?')
      .run(status, reason, row.op_id);
    return { opId: row.op_id, status, reason };
  }

  /**
   * An older change of the same row still waiting loses the columns this one wrote: the phone had already replaced
   * them, and accepting it later would bring the older text back here only (Arca 480). With nothing left to decide
   * it counts as applied.
   */
  private settleOvertaken(accepted: PendingRow, columns: string[]): void {
    const isOvertaken = (row: PendingRow): boolean =>
      row.kind === 'update' &&
      row.seq < accepted.seq &&
      row.device_id === accepted.device_id &&
      row.uuid === accepted.uuid;
    for (const older of this.rowsWithStatus('pending').filter(isOvertaken)) {
      const fields = Object.entries(toOperation(older).fields ?? {}).filter(([column]) => !columns.includes(column));
      const status: PendingStatus = fields.length > 0 ? 'pending' : 'applied';
      this.db
        .prepare('UPDATE sync_pending_ops SET fields_json = ?, status = ? WHERE seq = ?')
        .run(JSON.stringify(Object.fromEntries(fields)), status, older.seq);
    }
  }

  private rowsWithStatus(status: PendingStatus): PendingRow[] {
    return this.db
      .prepare(
        'SELECT seq, op_id, device_id, entity, uuid, kind, fields_json, changed_at FROM sync_pending_ops WHERE status = ? ORDER BY seq',
      )
      .all(status) as PendingRow[];
  }

  private currentRowOf(operation: SyncOperation): RowFields | null {
    const localId = this.log.localIdOf(operation.entity, operation.uuid) ?? this.replacedBy(operation);
    return localId === undefined ? null : this.exporter.exportRow(operation.entity, localId);
  }

  /** The local id of the row a new diary page (Arca 460) or a new answer would take the place of. */
  private replacedBy(operation: SyncOperation): number | undefined {
    const { entity, kind, fields } = operation;
    if (kind !== 'insert') return undefined;
    if (entity === 'sync_category_answers')
      return answerIdOf(this.db, answerTarget(this.db, this.log, operation, fields));
    if (entity !== 'project_diary') return undefined;
    const projectId = this.log.localIdOf('projects', String(fields?.project_id));
    return diaryPageOfDay(this.db, projectId, fields?.entry_date)?.id;
  }
}

function rowOf(op: SyncOperation): (string | null)[] {
  const fields = op.fields === null ? null : JSON.stringify(op.fields);
  return [op.opId, op.deviceId, op.entity, op.uuid, op.kind, fields, op.changedAt];
}

function toOperation(row: PendingRow): SyncOperation {
  const fields = row.fields_json === null ? null : (JSON.parse(row.fields_json) as RowFields);
  return {
    opId: row.op_id,
    deviceId: row.device_id,
    entity: row.entity,
    uuid: row.uuid,
    kind: row.kind,
    fields,
    changedAt: row.changed_at,
  };
}
