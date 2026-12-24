import type Database from 'better-sqlite3';

/**
 * What each article has in each category, as one row with an id of its own. The library keeps it in two tables that
 * have none (`article_categories` and `article_category_selections`), and choosing an option there deletes and
 * writes the rows again, so they cannot be followed one by one. An answer that was cleared stays as an empty row.
 */
const ANSWERS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS sync_category_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES project_categories(id) ON DELETE CASCADE,
    value TEXT,
    option_ids TEXT,
    UNIQUE (article_id, category_id)
  );
`;

const SOURCES = ['article_categories', 'article_category_selections'] as const;
const EVENTS = [
  { event: 'INSERT', row: 'NEW' },
  { event: 'UPDATE', row: 'NEW' },
  { event: 'DELETE', row: 'OLD' },
] as const;

const triggerName = (source: string, event: string): string => `sync_answers_${source}_${event.toLowerCase()}`;

const VALUE_SQL = `(SELECT value FROM article_categories source
  WHERE source.article_id = sync_category_answers.article_id AND source.category_id = sync_category_answers.category_id)`;
const OPTIONS_SQL = `(SELECT group_concat(option_id) FROM (SELECT option_id FROM article_category_selections source
  WHERE source.article_id = sync_category_answers.article_id AND source.category_id = sync_category_answers.category_id ORDER BY option_id))`;

/**
 * Copies the library's values to the answers that `where` picks, touching only the ones that differ. The table has no
 * alias: inside a trigger SQLite only takes one since a recent version (3.45 refuses it), and an older one, as in
 * other programs, then cannot open the library at all.
 */
const refreshSql = (where: string): string => `
  UPDATE sync_category_answers SET value = ${VALUE_SQL}, option_ids = ${OPTIONS_SQL}
  WHERE ${where} AND (value IS NOT ${VALUE_SQL} OR option_ids IS NOT ${OPTIONS_SQL});`;

/** `NOT EXISTS`, not `OR IGNORE`: the conflict rule of the write that fired a trigger replaces the trigger's own. */
const addMissingSql = (rows: string): string => `
  INSERT INTO sync_category_answers (article_id, category_id)
  SELECT DISTINCT article_id, category_id FROM (${rows}) AS found
  WHERE NOT EXISTS (SELECT 1 FROM sync_category_answers known
    WHERE known.article_id = found.article_id AND known.category_id = found.category_id);`;

function followSql(source: string, event: string, row: 'NEW' | 'OLD'): string {
  const add = row === 'NEW' ? addMissingSql('SELECT NEW.article_id AS article_id, NEW.category_id AS category_id') : '';
  return `
    CREATE TRIGGER IF NOT EXISTS ${triggerName(source, event)} AFTER ${event} ON ${source}
    BEGIN
      ${add}
      ${refreshSql(`article_id = ${row}.article_id AND category_id = ${row}.category_id`)}
    END;`;
}

/**
 * Creates the answers and keeps them up to date from now on. Safe to call on every start, and it catches up with
 * what was written while nothing followed it (no phone paired).
 *
 * @example followCategoryAnswers(db); // later, saving a category of an article changes its row in the table
 */
export function followCategoryAnswers(db: Database.Database): void {
  db.exec(ANSWERS_TABLE_SQL);
  db.exec(addMissingSql(SOURCES.map((source) => `SELECT article_id, category_id FROM ${source}`).join(' UNION ')));
  db.exec(refreshSql('1 = 1'));
  unfollowCategoryAnswers(db); // so a library that has an earlier version of the triggers gets these
  for (const source of SOURCES) {
    for (const { event, row } of EVENTS) db.exec(followSql(source, event, row));
  }
}

/**
 * Stops following, for when no phone is left. The rows stay, so an answer keeps its identity.
 *
 * @example unfollowCategoryAnswers(db);
 */
export function unfollowCategoryAnswers(db: Database.Database): void {
  for (const source of SOURCES) {
    for (const { event } of EVENTS) db.exec(`DROP TRIGGER IF EXISTS ${triggerName(source, event)}`);
  }
}
