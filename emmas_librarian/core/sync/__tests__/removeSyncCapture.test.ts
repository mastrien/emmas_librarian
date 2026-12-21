import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { ChangeLog } from '../ChangeLog';
import { LibrarySync } from '../LibrarySync';
import { installSyncSchema, removeSyncCapture } from '../syncSchema';

const SCHEMA = fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8');

let db: Database.Database;

beforeEach(() => {
  db = new Database(':memory:');
  db.exec(SCHEMA);
});

afterEach(() => db.close());

const run = (sql: string, ...params: unknown[]): number => Number(db.prepare(sql).run(...params).lastInsertRowid);
const logged = (): { entity: string; local_id: number; kind: string }[] =>
  db.prepare('SELECT entity, local_id, kind FROM sync_changes ORDER BY seq').all() as {
    entity: string;
    local_id: number;
    kind: string;
  }[];
const triggerCount = (): number =>
  (
    db
      .prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'sync\\_%' ESCAPE '\\'")
      .get() as { n: number }
  ).n;

/** A library that was synced for a while: a project with an article, edited several times, and one row deleted. */
function useLibraryWithHistory(): { project: number; article: number } {
  installSyncSchema(db);
  const project = run("INSERT INTO projects (name) VALUES ('Tese')");
  const article = run("INSERT INTO articles (project_id, title) VALUES (?, 'A')", project);
  const gone = run("INSERT INTO articles (project_id, title) VALUES (?, 'B')", project);
  for (let edit = 0; edit < 5; edit += 1) run('UPDATE articles SET title = ? WHERE id = ?', `A${edit}`, article);
  run('DELETE FROM articles WHERE id = ?', gone);
  return { project, article };
}

describe('removeSyncCapture (issue #212)', () => {
  it('stops capturing and empties the log', () => {
    const { project } = useLibraryWithHistory();
    expect(logged().length).toBeGreaterThan(5);

    removeSyncCapture(db);
    run("INSERT INTO articles (project_id, title) VALUES (?, 'depois')", project);

    expect(logged()).toEqual([]);
    expect(triggerCount()).toBe(0);
  });

  it('does nothing on a library where sync was never installed', () => {
    removeSyncCapture(db);

    const tables = db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'sync\\_%' ESCAPE '\\'").all();
    expect(tables).toEqual([]);
  });

  it('keeps the uuids, so rows have the same identity when a phone is paired again', () => {
    const { project } = useLibraryWithHistory();
    const log = new ChangeLog(db);
    const before = log.uuidOf('projects', project);

    removeSyncCapture(db);
    installSyncSchema(db);

    expect(log.uuidOf('projects', project)).toBe(before);
  });

  it('rebuilds the log as one insert per live row when a phone is paired again, not the history', () => {
    const { project, article } = useLibraryWithHistory();

    removeSyncCapture(db);
    installSyncSchema(db);

    expect(logged()).toEqual([
      { entity: 'projects', local_id: project, kind: 'insert' },
      { entity: 'articles', local_id: article, kind: 'insert' },
    ]);
  });

  it('does not bring back what is in the trash', () => {
    const { project } = useLibraryWithHistory();
    const trashed = run(
      "INSERT INTO articles (project_id, title, deleted_at) VALUES (?, 'Lixeira', datetime('now'))",
      project,
    );

    removeSyncCapture(db);
    installSyncSchema(db);

    expect(logged().some((entry) => entry.entity === 'articles' && entry.local_id === trashed)).toBe(false);
  });

  it('captures again after the schema is reinstalled, and a second install adds nothing', () => {
    const { article } = useLibraryWithHistory();
    removeSyncCapture(db);
    installSyncSchema(db);
    const rebuilt = logged().length;

    installSyncSchema(db);
    run("UPDATE articles SET title = 'novo' WHERE id = ?", article);

    expect(logged().length).toBe(rebuilt + 1);
    expect(logged().at(-1)).toEqual({ entity: 'articles', local_id: article, kind: 'update' });
  });

  it('is harmless when called twice', () => {
    useLibraryWithHistory();
    removeSyncCapture(db);
    expect(() => removeSyncCapture(db)).not.toThrow();
    expect(logged()).toEqual([]);
  });
});

describe('LibrarySync.suspend', () => {
  it('stops capture and gives fresh parts, with capture back on, at the next use', () => {
    const sync = new LibrarySync(db);
    const first = sync.parts();
    const project = run("INSERT INTO projects (name) VALUES ('P')");
    expect(first.log.latestSeq()).toBeGreaterThan(0);

    sync.suspend();
    run('UPDATE projects SET name = ? WHERE id = ?', 'P2', project);
    expect(logged()).toEqual([]);

    const second = sync.parts();
    expect(second).not.toBe(first);
    run('UPDATE projects SET name = ? WHERE id = ?', 'P3', project);
    expect(logged().at(-1)).toEqual({ entity: 'projects', local_id: project, kind: 'update' });
  });
});
