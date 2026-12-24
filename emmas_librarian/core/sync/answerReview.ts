import type Database from 'better-sqlite3';
import { answerIdOf, answerTarget, isListType } from './answerOperations';
import type { ChangeLog } from './ChangeLog';
import type { RowFields, SyncOperation } from './operations';

/** An answer in words, for the review screen: its row only has ids. */
export interface AnswerReview {
  article: string;
  category: string;
  /** What the article has in the category today; null for nothing. */
  now: string | null;
  /** What the phone answered; null when it cleared the category. */
  sent: string | null;
}

const YES_NO: { [value: string]: string } = { true: 'Sim', false: 'Não' };

/**
 * Says in words what a phone answered in a category of an article, and what is there now. `added` are the rows the
 * phone made that still wait too, by uuid: the answer may follow its own creation, or be of an article made there.
 *
 * @example new AnswerReviewer(db, log).review(operation, added) // { category: 'Método', sent: 'Survey', now: null, … }
 */
export class AnswerReviewer {
  constructor(
    private readonly db: Database.Database,
    private readonly log: ChangeLog,
  ) {}

  public review(operation: SyncOperation, added: Map<string, RowFields | null>): AnswerReview | null {
    if (operation.entity !== 'sync_category_answers') return null;
    const made = operation.kind === 'insert' ? operation.fields : (added.get(operation.uuid) ?? null);
    const target = answerTarget(this.db, this.log, operation, made);
    const categoryId = target?.categoryId ?? this.log.localIdOf('project_categories', String(made?.category_id));
    const category = this.one('SELECT name, type FROM project_categories WHERE id = ?', categoryId);
    const article = this.one('SELECT title FROM articles WHERE id = ?', target?.articleId);
    const type = String(category?.type ?? 'text');
    return {
      article: String(article?.title ?? added.get(String(made?.article_id))?.title ?? 'artigo removido'),
      category: String(category?.name ?? 'categoria removida'),
      now: this.answerNow(type, answerIdOf(this.db, target)),
      sent: this.inWords(type, operation.fields?.value, this.namesOfUuids(operation.fields?.option_ids)),
    };
  }

  private answerNow(type: string, answerId: number | undefined): string | null {
    const row = this.one('SELECT value, option_ids FROM sync_category_answers WHERE id = ?', answerId);
    const names = this.split(row?.option_ids).map((id) => this.optionName(Number(id)));
    return this.inWords(type, row?.value, names);
  }

  /** The column the type uses wins; the other one shows when that is all there is, as in the library's screens. */
  private inWords(type: string, value: unknown, optionNames: string[]): string | null {
    const options = optionNames.join(', ') || null;
    const text = typeof value === 'string' && value !== '' ? value : null;
    const shown = text !== null && type === 'boolean' ? (YES_NO[text] ?? text) : text;
    return isListType(type) ? (options ?? shown) : (shown ?? options);
  }

  private namesOfUuids(uuids: unknown): string[] {
    return this.split(uuids).map((uuid) => this.optionName(this.log.localIdOf('project_category_options', uuid)));
  }

  private optionName(id: number | undefined): string {
    return String(this.one('SELECT name FROM project_category_options WHERE id = ?', id)?.name ?? 'opção removida');
  }

  private split(list: unknown): string[] {
    return String(list ?? '')
      .split(',')
      .filter(Boolean);
  }

  private one(sql: string, id: number | undefined): RowFields | undefined {
    return this.db.prepare(sql).get(id) as RowFields | undefined;
  }
}
