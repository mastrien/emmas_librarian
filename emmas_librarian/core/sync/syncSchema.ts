import type Database from 'better-sqlite3';
import { randomUUID } from 'crypto';
import { followCategoryAnswers, unfollowCategoryAnswers } from './categoryAnswers';
import { SYNCED_TABLES, type SyncedTable } from './syncedTables';

/**
 * Side tables of the sync layer. They sit next to the library instead of inside its tables, so enabling sync
 * changes no existing column (the 1.2.0 release was pulled over a migration, issue #22).
 *
 * - sync_ids: the uuid of each row. A uuid outlives its row: that is what turns a delete into a tombstone.
 * - sync_changes: what changed on this computer, appended by triggers, read in order by `seq`.
 * - sync_state.applying: 1 while the sync layer itself writes, so its writes are not logged as local changes.
 * - sync_pending_ops: what a phone sent for a synced project, waiting for the user to confirm it on the desktop
 *   (the dry run). Nothing here touches the library until it is applied.
 */
const SYNC_TABLES_SQL = `
  CREATE TABLE IF NOT EXISTS sync_ids (
    entity TEXT NOT NULL,
    local_id INTEGER NOT NULL,
    uuid TEXT NOT NULL UNIQUE,
    PRIMARY KEY (entity, local_id)
  );
  CREATE TABLE IF NOT EXISTS sync_changes (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    entity TEXT NOT NULL,
    local_id INTEGER NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('insert', 'update', 'delete')),
    changed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE TABLE IF NOT EXISTS sync_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    applying INTEGER NOT NULL DEFAULT 0
  );
  INSERT OR IGNORE INTO sync_state (id, applying) VALUES (1, 0);
  CREATE TABLE IF NOT EXISTS sync_pending_ops (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    op_id TEXT NOT NULL UNIQUE,
    device_id TEXT NOT NULL,
    entity TEXT NOT NULL,
    uuid TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('insert', 'update', 'delete')),
    fields_json TEXT,
    changed_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'rejected', 'skipped')),
    skip_reason TEXT
  );
`;

const NOT_APPLYING = '(SELECT applying FROM sync_state WHERE id = 1) = 0';

function triggerSql(table: string, suffix: string, event: string, rowRef: 'NEW' | 'OLD', kind: string): string {
  return `
    CREATE TRIGGER IF NOT EXISTS sync_${table}_${suffix} AFTER ${event} ON ${table}
    WHEN ${NOT_APPLYING}
    BEGIN
      INSERT INTO sync_changes (entity, local_id, kind) VALUES ('${table}', ${rowRef}.id, '${kind}');
    END;`;
}

/** The suffixes of a table's three capture triggers (insert, update, delete); `removeSyncCapture` drops the same names. */
const CAPTURE_SUFFIXES = ['ai', 'au', 'ad'] as const;

function captureTriggersSql(table: SyncedTable): string {
  const name = table.entity;
  return [
    triggerSql(name, CAPTURE_SUFFIXES[0], 'INSERT', 'NEW', 'insert'),
    triggerSql(name, CAPTURE_SUFFIXES[1], 'UPDATE', 'NEW', 'update'),
    triggerSql(name, CAPTURE_SUFFIXES[2], 'DELETE', 'OLD', 'delete'),
  ].join('\n');
}

/** Whether the table keeps a trash flag (`deleted_at`); not every synced table does. */
function hasTrashColumn(db: Database.Database, table: SyncedTable): boolean {
  const columns = db.prepare(`PRAGMA table_info(${table.entity})`).all() as { name: string }[];
  return columns.some((column) => column.name === 'deleted_at');
}

/**
 * Gives a uuid to every row of the table that has none yet (rows that existed before sync was enabled) and logs
 * each of them as an `insert`, exactly as the capture trigger would have. Without that entry the phone would
 * never receive the library that was already there: the endpoint only reads `sync_changes`.
 *
 * Rows in the trash (`deleted_at` set) get a uuid but no entry: the phone never knew them and must not show
 * them. If one is restored later, the `update` the trigger logs then brings it. Only rows without a uuid are
 * touched, so a second install adds nothing.
 */
function assignMissingUuids(db: Database.Database, table: SyncedTable): void {
  // A row made after the triggers exist already has its own log entry (its uuid is only minted on first read).
  const notTrashed = hasTrashColumn(db, table) ? 'deleted_at IS NULL' : '1 = 1';
  const alive = `${notTrashed} AND id NOT IN (SELECT local_id FROM sync_changes WHERE entity = '${table.entity}')`;
  const missing = db
    .prepare(
      `SELECT id, ${alive} AS alive FROM ${table.entity}
       WHERE id NOT IN (SELECT local_id FROM sync_ids WHERE entity = ?) ORDER BY id`,
    )
    .all(table.entity) as { id: number; alive: number }[];
  const insertId = db.prepare('INSERT INTO sync_ids (entity, local_id, uuid) VALUES (?, ?, ?)');
  const logInsert = db.prepare("INSERT INTO sync_changes (entity, local_id, kind) VALUES (?, ?, 'insert')");
  for (const row of missing) {
    insertId.run(table.entity, row.id, randomUUID());
    if (row.alive) logInsert.run(table.entity, row.id);
  }
}

/**
 * Logs an `insert` for every live row that has no entry yet. It is what a phone paired after an unpair needs: the
 * log was emptied then (#212), and the endpoint only reads `sync_changes`, so without these entries the new phone
 * would receive nothing of the library that is already there.
 */
function logLiveRowsMissingFromLog(db: Database.Database, table: SyncedTable): void {
  const notTrashed = hasTrashColumn(db, table) ? 'deleted_at IS NULL' : '1 = 1';
  db.prepare(
    `INSERT INTO sync_changes (entity, local_id, kind)
     SELECT ?, id, 'insert' FROM ${table.entity}
     WHERE ${notTrashed} AND id NOT IN (SELECT local_id FROM sync_changes WHERE entity = ?) ORDER BY id`,
  ).run(table.entity, table.entity);
}

/**
 * Turns on change capture for the synced tables. Safe to call on every start: every step is idempotent. When the
 * log is empty (never used, or emptied by `removeSyncCapture`) it is rebuilt as one `insert` per live row, which is
 * exactly what a phone that has nothing yet must be sent.
 *
 * @example installSyncSchema(db); // rows get uuids; later writes to `articles` land in sync_changes
 */
export function installSyncSchema(db: Database.Database): void {
  db.transaction(() => {
    db.exec(SYNC_TABLES_SQL);
    followCategoryAnswers(db);
    const logWasEmpty = db.prepare('SELECT 1 FROM sync_changes LIMIT 1').get() === undefined;
    for (const table of SYNCED_TABLES) {
      db.exec(captureTriggersSql(table));
      // First, so the log follows the ids: the phone shows options in the order they arrive (#269 review).
      if (logWasEmpty) logLiveRowsMissingFromLog(db, table);
      assignMissingUuids(db, table);
    }
  })();
}

/**
 * Stops change capture and forgets the log, for when the phone is unpaired: without a phone nobody reads
 * `sync_changes`, so the triggers would only grow it (and slow every write) until the end of time, and the next
 * phone would be sent the whole accumulated history (#212). The uuids stay, so rows keep the same identity when
 * a phone is paired again; `installSyncSchema` then rebuilds the log from the rows as they are. Does nothing
 * where sync was never installed.
 *
 * @example removeSyncCapture(db); // after the last phone was revoked
 */
export function removeSyncCapture(db: Database.Database): void {
  db.transaction(() => {
    const installed = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sync_changes'").get();
    if (!installed) return;
    unfollowCategoryAnswers(db);
    for (const { entity } of SYNCED_TABLES) {
      for (const suffix of CAPTURE_SUFFIXES) db.exec(`DROP TRIGGER IF EXISTS sync_${entity}_${suffix}`);
    }
    db.exec('DELETE FROM sync_changes');
  })();
}
