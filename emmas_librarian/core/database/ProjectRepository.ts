import type { Database } from 'better-sqlite3';
import {
  Project,
  ProjectCategory,
  CategoryOption,
  CategoryOptionsInput,
  ProjectNavCounts,
  ScreeningSummary,
} from '../../src/types';
import fs from 'fs';
import { deletePdfIfUnused } from './sharedPdfFiles';
import type { CategoryKind, CategorySetEntry, CategorySetResult } from '../../src/utils/categoryTemplates';

const normalizeCategoryName = (name: string): string => name.trim().toLocaleLowerCase('pt-BR');

export class ProjectRepository {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  createProject(name: string): Project {
    const stmt = this.db.prepare('INSERT INTO projects (name, created_at) VALUES (?, ?)');
    const info = stmt.run(name, new Date().toISOString());
    return this.getProject(Number(info.lastInsertRowid)) as Project;
  }

  getProject(id: number): Project | undefined {
    return this.db.prepare('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(id) as Project | undefined;
  }

  /**
   * The counts the project sidebar shows, in one query so it does not load every article to count them.
   * Articles count like the article list: every status, without the ones in the trash.
   *
   * @example repo.getNavCounts(1) // { articles: 96, categories: 4, searches: 2, investigations: 2 }
   */
  getNavCounts(projectId: number): ProjectNavCounts {
    return this.db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM articles WHERE project_id = @id AND deleted_at IS NULL) AS articles,
           (SELECT COUNT(*) FROM project_categories WHERE project_id = @id) AS categories,
           (SELECT COUNT(*) FROM search_history WHERE project_id = @id) AS searches,
           (SELECT COUNT(*) FROM massive_investigations WHERE project_id = @id) AS investigations`,
      )
      .get({ id: projectId }) as ProjectNavCounts;
  }

  /**
   * Records that the project was opened now (ISO, like created_at), so the home can list recent ones first.
   *
   * @example repo.markProjectOpened(1)
   */
  markProjectOpened(projectId: number): void {
    this.db.prepare('UPDATE projects SET last_opened_at = ? WHERE id = ?').run(new Date().toISOString(), projectId);
  }

  /**
   * How far the screening went in each project that used the review: a project counts as "systematic review" once
   * an article got a decision (opening the section only seeds the labels, which is not using it). Progress is the
   * articles decided at title and abstract plus the archived ones, since archiving is a result of the screening.
   * Projects that never used it are absent from the result.
   *
   * @example repo.getScreeningSummaries() // { 3: { decided: 12 } }
   */
  getScreeningSummaries(): Record<number, ScreeningSummary> {
    const rows = this.db
      .prepare(
        `SELECT p.id AS project_id,
           (SELECT COUNT(*) FROM articles a
             WHERE a.project_id = p.id AND a.deleted_at IS NULL
               AND (a.status = 'archived'
                 OR EXISTS (SELECT 1 FROM screening_decisions d WHERE d.article_id = a.id AND d.stage = 'title'))) AS decided
         FROM projects p
         WHERE p.deleted_at IS NULL
           AND EXISTS (SELECT 1 FROM screening_decisions d JOIN articles a ON a.id = d.article_id
                        WHERE a.project_id = p.id)`,
      )
      .all() as { project_id: number; decided: number }[];
    return Object.fromEntries(rows.map((row) => [row.project_id, { decided: row.decided }]));
  }

  /**
   * The project's "Sobre o projeto" page in markdown; empty until the user writes it.
   *
   * @example repo.getProjectAbout(1) // '## Objetivo\n…'
   */
  getProjectAbout(id: number): string {
    const row = this.db.prepare('SELECT about_markdown FROM projects WHERE id = ?').get(id) as
      | { about_markdown: string | null }
      | undefined;
    return row?.about_markdown ?? '';
  }

  updateProjectAbout(id: number, markdown: string): void {
    this.db.prepare('UPDATE projects SET about_markdown = ? WHERE id = ?').run(markdown, id);
  }

  updateProjectWritingPad(id: number, content: string) {
    const stmt = this.db.prepare('UPDATE projects SET writing_pad = ? WHERE id = ?');
    stmt.run(content, id);
  }

  getProjectWritingPad(id: number): string | null {
    const row = this.db.prepare('SELECT writing_pad FROM projects WHERE id = ?').get(id) as { writing_pad?: string };
    return row?.writing_pad || null;
  }

  updateProject(id: number, name: string): void {
    this.db.prepare('UPDATE projects SET name = ? WHERE id = ?').run(name, id);
  }

  deleteProject(id: number): void {
    this.db.prepare("UPDATE projects SET deleted_at = datetime('now') WHERE id = ?").run(id);
  }

  deleteProjectPermanent(id: number): void {
    const transaction = this.db.transaction(() => {
      // 1. Delete articles, and their PDFs once no other project's article uses them (#68)
      const articles = this.db.prepare('SELECT id, local_file_path FROM articles WHERE project_id = ?').all(id) as {
        id: number;
        local_file_path?: string;
      }[];
      for (const article of articles) {
        this.db.prepare('DELETE FROM highlights WHERE article_id = ?').run(article.id);
        this.db.prepare('DELETE FROM annotations WHERE article_id = ?').run(article.id);
        this.db.prepare('DELETE FROM articles WHERE id = ?').run(article.id);
        deletePdfIfUnused(this.db, article.local_file_path, `article ${article.id}`);
      }

      // 2. Delete project documents and their files
      const docs = this.db
        .prepare('SELECT id, local_file_path FROM project_documents WHERE project_id = ?')
        .all(id) as { id: number; local_file_path: string }[];
      for (const doc of docs) {
        if (doc.local_file_path) {
          try {
            if (fs.existsSync(doc.local_file_path)) fs.unlinkSync(doc.local_file_path);
          } catch (err) {
            console.error(`Failed to delete document file ${doc.id}:`, err);
          }
        }
        this.db.prepare('DELETE FROM project_documents WHERE id = ?').run(doc.id);
      }

      // 3. Delete other related records
      this.db.prepare('DELETE FROM search_history WHERE project_id = ?').run(id);
      this.db.prepare('DELETE FROM project_diary WHERE project_id = ?').run(id);
      this.db.prepare('DELETE FROM project_diary_history WHERE project_id = ?').run(id);

      // 4. Finally delete the project
      this.db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    });

    transaction();
  }

  getAllProjects(): Project[] {
    const stmt = this.db.prepare('SELECT * FROM projects WHERE deleted_at IS NULL ORDER BY created_at DESC');
    return stmt.all() as Project[];
  }

  getProjectCategories(projectId: number): ProjectCategory[] {
    const cats = this.db
      // The dragged order (Arca 202). The ones never dragged have no position and follow in creation order, so a
      // template's categories and options read back in the order the template lists them (#46).
      .prepare('SELECT * FROM project_categories WHERE project_id = ? ORDER BY position IS NULL, position, id')
      .all(projectId) as ProjectCategory[];

    for (const cat of cats) {
      if (cat.type === 'enum' || cat.type === 'multiselect') {
        const opts = this.db
          .prepare('SELECT * FROM project_category_options WHERE category_id = ? ORDER BY id')
          .all(cat.id) as CategoryOption[];
        cat.parsedOptions = opts;
      }
    }
    return cats;
  }

  /**
   * Saves the order of a project's categories as the ids are listed; ids of other projects are ignored.
   *
   * @example repo.reorderProjectCategories(3, [9, 7, 8])
   */
  reorderProjectCategories(projectId: number, orderedIds: number[]): void {
    const place = this.db.prepare('UPDATE project_categories SET position = ? WHERE id = ? AND project_id = ?');
    this.db.transaction(() => orderedIds.forEach((id, position) => place.run(position, id, projectId)))();
  }

  createProjectCategory(projectId: number, name: string, type: CategoryKind, options?: CategoryOptionsInput): number {
    const stmt = this.db.prepare('INSERT INTO project_categories (project_id, name, type) VALUES (?, ?, ?)');
    const info = stmt.run(projectId, name, type);
    const categoryId = info.lastInsertRowid as number;
    if ((type === 'enum' || type === 'multiselect') && Array.isArray(options)) {
      this.syncProjectCategoryOptions(categoryId, options);
    } else if (typeof options === 'string') {
      this.db.prepare('UPDATE project_categories SET options = ? WHERE id = ?').run(options, categoryId);
    }
    return categoryId;
  }

  /**
   * Adds a template's or an imported set's categories, with their options, in the set's order, all or nothing. Names
   * the project already has (ignoring case and spaces) are skipped, never replaced: nothing is deleted (#46).
   *
   * Usage:
   *   repo.applyCategorySet(projectId, CATEGORY_TEMPLATES[0].categories); // { created: [...], skipped: [] }
   */
  applyCategorySet(projectId: number, entries: CategorySetEntry[]): CategorySetResult {
    const taken = new Set(this.getProjectCategories(projectId).map((c) => normalizeCategoryName(c.name)));
    const result: CategorySetResult = { created: [], skipped: [] };
    this.db.transaction(() => {
      for (const entry of entries) {
        const key = normalizeCategoryName(entry.name);
        if (taken.has(key)) {
          result.skipped.push(entry.name);
          continue;
        }
        taken.add(key);
        this.insertCategoryEntry(projectId, entry);
        result.created.push(entry.name);
      }
    })();
    return result;
  }

  private insertCategoryEntry(projectId: number, entry: CategorySetEntry): void {
    const info = this.db
      .prepare('INSERT INTO project_categories (project_id, name, type) VALUES (?, ?, ?)')
      .run(projectId, entry.name, entry.type);
    const addOption = this.db.prepare('INSERT INTO project_category_options (category_id, name) VALUES (?, ?)');
    for (const option of entry.options ?? []) addOption.run(info.lastInsertRowid, option);
  }

  deleteProjectCategory(categoryId: number): void {
    const stmt = this.db.prepare('DELETE FROM project_categories WHERE id = ?');
    stmt.run(categoryId);
  }

  addProjectCategoryOption(categoryId: number, name: string): void {
    const stmt = this.db.prepare('INSERT INTO project_category_options (category_id, name) VALUES (?, ?)');
    stmt.run(categoryId, name);
  }

  removeProjectCategoryOption(optionId: number): void {
    const stmt = this.db.prepare('DELETE FROM project_category_options WHERE id = ?');
    stmt.run(optionId);
  }

  public updateProjectCategory(
    categoryId: number,
    name: string,
    type: CategoryKind,
    options?: CategoryOptionsInput,
  ): void {
    this.db.prepare('UPDATE project_categories SET name = ?, type = ? WHERE id = ?').run(name, type, categoryId);
    if ((type === 'enum' || type === 'multiselect') && Array.isArray(options)) {
      this.syncProjectCategoryOptions(categoryId, options);
    } else if (typeof options === 'string') {
      this.db.prepare('UPDATE project_categories SET options = ? WHERE id = ?').run(options, categoryId);
    }
  }

  public syncProjectCategoryOptions(categoryId: number, options: { id?: number; name: string }[]): void {
    const existing = this.db
      .prepare('SELECT id FROM project_category_options WHERE category_id = ?')
      .all(categoryId) as { id: number }[];
    const existingIds = new Set(existing.map((e) => e.id));
    const toKeep = new Set<number>();

    const updateStmt = this.db.prepare('UPDATE project_category_options SET name = ? WHERE id = ? AND category_id = ?');
    const insertStmt = this.db.prepare('INSERT INTO project_category_options (category_id, name) VALUES (?, ?)');
    const deleteStmt = this.db.prepare('DELETE FROM project_category_options WHERE id = ? AND category_id = ?');

    const transaction = this.db.transaction(() => {
      for (const opt of options) {
        if (opt.id) {
          updateStmt.run(opt.name, opt.id, categoryId);
          toKeep.add(opt.id);
        } else {
          const res = insertStmt.run(categoryId, opt.name);
          toKeep.add(res.lastInsertRowid as number);
        }
      }

      for (const id of existingIds) {
        if (!toKeep.has(id)) {
          deleteStmt.run(id, categoryId);
        }
      }
    });
    transaction();
  }
}
