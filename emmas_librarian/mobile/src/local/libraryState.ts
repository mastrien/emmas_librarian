import type { RowFields, SyncOperation } from '../../../core/sync/operations';
import { SYNCED_TABLES, type SyncedEntity } from '../../../core/sync/syncedTables';

/** Where a project came from. Only the computer's projects ("synced") are mirrored; "own" ones live on the phone. */
export type ProjectOrigin = 'synced' | 'own';

/**
 * A row as the phone keeps it: the wire columns, plus a local numeric `id` for the screens. Columns that point
 * to another row hold that row's uuid (the wire form), so a change can be sent without translating.
 */
export interface LocalRow extends RowFields {
  id: number;
  uuid: string;
}

/** How to put things back when the computer rejects a change the phone made. */
export type UndoStep =
  | { action: 'remove'; entity: SyncedEntity; uuid: string }
  | { action: 'restore'; entity: SyncedEntity; row: LocalRow };

export interface OutboxEntry {
  operation: SyncOperation;
  undo: UndoStep;
  /** Its row is gone and the person was already told, with their last text; its own decision has nothing to add. */
  told?: boolean;
  /** Never sent, so it can still be rewritten; absent once a sync carried it (and in copies saved before this). */
  unsent?: boolean;
}

/** A change the computer did not take, kept until the person has seen it: undoing it erased what they wrote. */
export interface UndoneChange {
  id: string;
  sign: '+' | '~' | '−';
  label: string;
  /** What had been written, so it can be copied; null when the change wrote no text. */
  text: string | null;
  /** `refused` by the person at the computer, or `unfit`: the row it touches is not there any more. */
  why: 'refused' | 'unfit';
}

export type RowsByEntity = { [entity in SyncedEntity]: LocalRow[] };

/** Everything the phone stores about the library; one JSON document, saved after each change. */
export interface LibraryState {
  version: 1;
  deviceId: string;
  /** Position in the computer's change log that this phone already has. */
  cursor: number;
  nextId: { [entity in SyncedEntity]: number };
  rows: RowsByEntity;
  /** Project uuid → origin; a project not listed here came from the computer. */
  origins: { [projectUuid: string]: ProjectOrigin };
  /** Changes made on the phone that the computer has not decided on yet. */
  outbox: OutboxEntry[];
  /** Decisions already processed, to be told to the computer on the next sync. */
  processed: string[];
  /** Changes undone that the person has not put away yet; absent in copies saved before it was kept. */
  undone?: UndoneChange[];
  /** When the last exchange with the computer ended; absent in copies saved before it was kept. */
  lastSyncAt?: string | null;
}

function perEntity<T>(make: () => T): { [entity in SyncedEntity]: T } {
  const result = {} as { [entity in SyncedEntity]: T };
  for (const table of SYNCED_TABLES) result[table.entity] = make();
  return result;
}

/**
 * A copy saved by an older app, with room for the tables that started to sync after it.
 *
 * @example withEveryEntity(saved).rows.project_categories // [] until the next sync brings them
 */
export function withEveryEntity(saved: LibraryState): LibraryState {
  return {
    ...saved,
    nextId: { ...perEntity(() => 1), ...saved.nextId },
    rows: { ...perEntity<LocalRow[]>(() => []), ...saved.rows },
  };
}

export function emptyState(deviceId: string): LibraryState {
  return {
    version: 1,
    deviceId,
    cursor: 0,
    nextId: perEntity(() => 1),
    rows: perEntity(() => []),
    origins: {},
    outbox: [],
    processed: [],
    undone: [],
    lastSyncAt: null,
  };
}
