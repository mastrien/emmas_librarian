import type Database from 'better-sqlite3';

/** How many earlier texts of one diary page are kept. */
const KEPT_VERSIONS = 10;

/**
 * Saves the text a diary page is about to lose, and drops what is older than the last ten.
 *
 * @example keepDiaryVersion(db, 1, '2026-03-05', 'o texto que será substituído');
 */
export function keepDiaryVersion(db: Database.Database, projectId: number, entryDate: string, content: string): void {
  db.prepare('INSERT INTO project_diary_history (project_id, entry_date, content) VALUES (?, ?, ?)').run(
    projectId,
    entryDate,
    content,
  );
  db.prepare(
    `DELETE FROM project_diary_history
     WHERE project_id = ? AND entry_date = ?
       AND id NOT IN (
         SELECT id FROM project_diary_history WHERE project_id = ? AND entry_date = ? ORDER BY id DESC LIMIT ?
       )`,
  ).run(projectId, entryDate, projectId, entryDate, KEPT_VERSIONS);
}
