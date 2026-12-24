import type Database from 'better-sqlite3';
import type { FieldValue } from './operations';

/**
 * The diary page a project already has for a day, or undefined. There is one page a day, so a new page a phone
 * sends for that day takes its place instead of being added.
 *
 * @example diaryPageOfDay(db, 3, '2026-11-21') // { id: 12, content: 'Li dois artigos' }
 */
export function diaryPageOfDay(
  db: Database.Database,
  projectId: FieldValue | undefined,
  entryDate: FieldValue | undefined,
): { id: number; content: string } | undefined {
  return db
    .prepare('SELECT id, content FROM project_diary WHERE project_id = ? AND entry_date = ?')
    .get(projectId, entryDate) as { id: number; content: string } | undefined;
}
