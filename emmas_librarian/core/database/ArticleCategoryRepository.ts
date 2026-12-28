import type { Database } from 'better-sqlite3';
import { ArticleCategory } from '../../src/types';

type AnswerRow = ArticleCategory & { article_id: number };
type SelectionRow = AnswerRow & { option_id: number; option_name: string };
type ChosenOptions = AnswerRow & { option_ids: number[]; option_names: string[] };

const isList = (type: string): boolean => type === 'enum' || type === 'multiselect';
const pairKey = (row: AnswerRow): string => `${row.article_id}-${row.category_id}`;

/** One entry for each article and category, with every option chosen there. */
function groupSelections(selections: SelectionRow[]): Map<string, ChosenOptions> {
  const chosen = new Map<string, ChosenOptions>();
  for (const { option_id, option_name, ...pair } of selections) {
    const entry = chosen.get(pairKey(pair)) ?? { ...pair, option_ids: [], option_names: [] };
    entry.option_ids.push(option_id);
    entry.option_names.push(option_name);
    entry.value = entry.option_names.join(', ');
    chosen.set(pairKey(pair), entry);
  }
  return chosen;
}

/**
 * An article may have both a text and options in a category: its type changed, or the library is from when lists
 * were kept as text. The one that the type uses wins; the other shows only when it is all there is (Arca 482).
 */
function oneAnswerEach(texts: AnswerRow[], selections: SelectionRow[]): ArticleCategory[] {
  const chosen = groupSelections(selections);
  const shownTexts = texts.filter((text) => !isList(text.type) || !chosen.has(pairKey(text)));
  const answeredInText = new Set(shownTexts.map(pairKey));
  return [...shownTexts, ...[...chosen.values()].filter((entry) => !answeredInText.has(pairKey(entry)))];
}

/**
 * Per-article values of the project's custom categories (text/boolean values and enum/multiselect options).
 *
 * Usage:
 *   new ArticleCategoryRepository(db).setArticleCategory(articleId, categoryId, 'Survey');
 */
export class ArticleCategoryRepository {
  constructor(private db: Database) {}

  /** What an article has in each category, once each. */
  public getArticleCategories(articleId: number): ArticleCategory[] {
    return this.answersWhere('answer.article_id = ?', articleId);
  }

  /** What every article of a project has in each category, once each. */
  public getAllProjectArticleCategories(projectId: number): ArticleCategory[] {
    return this.answersWhere('pc.project_id = ?', projectId);
  }

  private answersWhere(where: 'answer.article_id = ?' | 'pc.project_id = ?', id: number): ArticleCategory[] {
    const texts = this.db
      .prepare(
        `
      SELECT answer.article_id, answer.category_id, answer.value, pc.name, pc.type
      FROM article_categories answer
      JOIN project_categories pc ON answer.category_id = pc.id
      WHERE ${where}
    `,
      )
      .all(id) as AnswerRow[];
    const selections = this.db
      .prepare(
        `
      SELECT answer.article_id, answer.category_id, answer.option_id, pco.name as option_name, pc.name, pc.type
      FROM article_category_selections answer
      JOIN project_categories pc ON answer.category_id = pc.id
      JOIN project_category_options pco ON answer.option_id = pco.id
      WHERE ${where}
      ORDER BY answer.option_id
    `,
      )
      .all(id) as SelectionRow[];
    return oneAnswerEach(texts, selections);
  }

  /** Clears both the text and the options: the one that the type does not use would show up in its place. */
  private clearAnswer(articleId: number, categoryId: number): void {
    for (const table of ['article_categories', 'article_category_selections']) {
      this.db.prepare(`DELETE FROM ${table} WHERE article_id = ? AND category_id = ?`).run(articleId, categoryId);
    }
  }

  /** `value` is the text, or for a list the option names or ids joined by commas, or the exact option ids. */
  public setArticleCategory(articleId: number, categoryId: number, value: string | number[] | null): void {
    const pc = this.db.prepare('SELECT type FROM project_categories WHERE id = ?').get(categoryId) as
      | { type: string }
      | undefined;
    if (!pc) return;
    if (value === null || String(value).trim() === '') {
      this.clearAnswer(articleId, categoryId);
      return;
    }

    if (isList(pc.type)) {
      this.db
        .prepare('DELETE FROM article_category_selections WHERE article_id = ? AND category_id = ?')
        .run(articleId, categoryId);

      let idsToInsert: number[] = [];
      if (Array.isArray(value)) {
        idsToInsert = value.map(Number).filter((n) => !isNaN(n));
      } else {
        const parts = value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const options = this.db
          .prepare('SELECT id, name FROM project_category_options WHERE category_id = ?')
          .all(categoryId) as { id: number; name: string }[];
        for (const p of parts) {
          const exact = options.find((o) => o.name === p || String(o.id) === p);
          if (exact) idsToInsert.push(exact.id);
        }
      }

      const insertStmt = this.db.prepare(
        'INSERT INTO article_category_selections (article_id, category_id, option_id) VALUES (?, ?, ?)',
      );
      for (const optId of idsToInsert) {
        try {
          insertStmt.run(articleId, categoryId, optId);
        } catch {
          // The same option may be listed twice; the (article, category, option) primary key keeps one row.
        }
      }
    } else {
      this.db
        .prepare(
          `
        INSERT INTO article_categories (article_id, category_id, value)
        VALUES (?, ?, ?)
        ON CONFLICT(article_id, category_id) DO UPDATE SET value = excluded.value
      `,
        )
        .run(articleId, categoryId, String(value));
    }
  }
}
