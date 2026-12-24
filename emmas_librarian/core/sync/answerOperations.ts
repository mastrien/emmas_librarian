import type Database from 'better-sqlite3';
import { ArticleCategoryRepository } from '../database/ArticleCategoryRepository';
import type { ChangeLog } from './ChangeLog';
import type { ApplyOutcome } from './OperationApplier';
import type { FieldValue, RowFields, SyncOperation } from './operations';

export interface AnswerTarget {
  articleId: number;
  categoryId: number;
}

const skipped = (reason: string): ApplyOutcome => ({ status: 'skipped', reason });

/** Whether a category is answered with its options instead of a text. */
export const isListType = (type: string): boolean => type === 'enum' || type === 'multiselect';

/** The answer an article already has in a category, or undefined. There is one for each pair. */
export function answerIdOf(db: Database.Database, target: AnswerTarget | undefined): number | undefined {
  const found = db
    .prepare('SELECT id FROM sync_category_answers WHERE article_id = ? AND category_id = ?')
    .get(target?.articleId, target?.categoryId) as { id: number } | undefined;
  return found?.id;
}

/**
 * The article and the category an answer is about, or undefined when this computer does not have both. `made` are
 * the fields the answer was created with, for one that is not here yet.
 *
 * @example answerTarget(db, log, operation, operation.fields) // { articleId: 12, categoryId: 3 }
 */
export function answerTarget(
  db: Database.Database,
  log: ChangeLog,
  operation: SyncOperation,
  made: RowFields | null,
): AnswerTarget | undefined {
  const known = db
    .prepare('SELECT article_id AS articleId, category_id AS categoryId FROM sync_category_answers WHERE id = ?')
    .get(log.localIdOf('sync_category_answers', operation.uuid)) as AnswerTarget | undefined;
  if (known) return known;
  const articleId = log.localIdOf('articles', String(made?.article_id));
  const categoryId = log.localIdOf('project_categories', String(made?.category_id));
  return articleId === undefined || categoryId === undefined ? undefined : { articleId, categoryId };
}

/** The local ids of the options, or undefined when one of them is not in the category any more. */
function optionsHere(
  db: Database.Database,
  log: ChangeLog,
  categoryId: number,
  uuids: FieldValue,
): number[] | undefined {
  const inCategory = db.prepare('SELECT 1 FROM project_category_options WHERE id = ? AND category_id = ?');
  const ids = String(uuids ?? '')
    .split(',')
    .filter(Boolean)
    .map((uuid) => log.localIdOf('project_category_options', uuid));
  const present = ids.filter((id): id is number => id !== undefined && inCategory.get(id, categoryId) !== undefined);
  return present.length === ids.length ? present : undefined;
}

const fitsYesNo = (value: FieldValue): boolean => value === null || value === 'true' || value === 'false';

/** What to write in the category as it is today, or why the phone's answer does not fit it any more. */
function answerToWrite(
  db: Database.Database,
  log: ChangeLog,
  operation: SyncOperation,
  category: { id: number; name: string; type: string },
): { value: string | number[] | null } | { reason: string } {
  const answered = operation.fields?.[isListType(category.type) ? 'option_ids' : 'value'];
  const changedType = { reason: `the category "${category.name}" is now of type "${category.type}"` };
  if (answered === undefined || (operation.kind === 'insert' && answered === null)) return changedType;
  if (!isListType(category.type)) {
    if (category.type === 'boolean' && !fitsYesNo(answered)) return changedType;
    return { value: answered === null ? null : String(answered) };
  }
  const options = optionsHere(db, log, category.id, answered);
  return options ? { value: options } : { reason: `an option chosen in "${category.name}" does not exist any more` };
}

/**
 * Writes the answer of a phone through the tables the library keeps it in; `sync_category_answers` only follows
 * them. The result goes back to the phone as a change of this computer: a new answer may take the place of one
 * that was already here, with columns the phone never saw.
 *
 * @example applyAnswer(db, log, operation) // { status: 'applied' }
 */
export function applyAnswer(db: Database.Database, log: ChangeLog, operation: SyncOperation): ApplyOutcome {
  if (operation.kind === 'delete') return skipped('an answer is cleared, never deleted');
  const target = answerTarget(db, log, operation, operation.kind === 'insert' ? operation.fields : null);
  const category = db.prepare('SELECT id, name, type FROM project_categories WHERE id = ?').get(target?.categoryId) as
    | { id: number; name: string; type: string }
    | undefined;
  const article = db.prepare('SELECT 1 FROM articles WHERE id = ?').get(target?.articleId);
  if (!target || !category || !article) {
    return skipped(`the article or the category of answer ${operation.uuid} does not exist on this computer`);
  }
  const answer = answerToWrite(db, log, operation, category);
  if ('reason' in answer) return skipped(answer.reason);
  new ArticleCategoryRepository(db).setArticleCategory(target.articleId, target.categoryId, answer.value);
  const answerId = answerIdOf(db, target);
  if (answerId === undefined) return skipped(`answer ${operation.uuid} was not written`);
  if (operation.kind === 'insert') log.bindUuid('sync_category_answers', answerId, operation.uuid);
  log.logUpdate('sync_category_answers', answerId);
  return { status: 'applied' };
}
