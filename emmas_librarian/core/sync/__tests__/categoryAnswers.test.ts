import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { ArticleCategoryRepository } from '../../database/ArticleCategoryRepository';
import { ProjectRepository } from '../../database/ProjectRepository';
import { installSyncSchema, removeSyncCapture } from '../syncSchema';

const SCHEMA = fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8');

let db: Database.Database;
let projects: ProjectRepository;
let answers: ArticleCategoryRepository;
let project: number;
let article: number;

const run = (sql: string, ...params: (string | number)[]): number =>
  Number(db.prepare(sql).run(...params).lastInsertRowid);
const rows = () => db.prepare('SELECT * FROM sync_category_answers ORDER BY id').all();
const optionIds = (category: number): number[] =>
  (projects.getProjectCategories(project).find(({ id }) => id === category)?.parsedOptions ?? []).map(({ id }) =>
    Number(id),
  );
const loggedAnswers = (): string[] =>
  (
    db.prepare("SELECT kind FROM sync_changes WHERE entity = 'sync_category_answers' ORDER BY seq").all() as {
      kind: string;
    }[]
  ).map(({ kind }) => kind);

beforeEach(() => {
  db = new Database(':memory:');
  db.exec(SCHEMA);
  projects = new ProjectRepository(db);
  answers = new ArticleCategoryRepository(db);
  project = run("INSERT INTO projects (name) VALUES ('Tese')");
  article = run("INSERT INTO articles (project_id, title) VALUES (?, 'A')", project);
});

afterEach(() => db.close());

describe('the answers of the articles, as rows the sync can follow', () => {
  it('starts with what the library already had, once however many times it is installed', () => {
    const category = projects.createProjectCategory(project, 'Nota', 'text');
    answers.setArticleCategory(article, category, 'reler');

    installSyncSchema(db);
    installSyncSchema(db);

    expect(rows()).toEqual([{ id: 1, article_id: article, category_id: category, value: 'reler', option_ids: null }]);
    expect(loggedAnswers()).toEqual(['insert']);
  });

  it('keeps the same row while the options are chosen, changed and cleared', () => {
    installSyncSchema(db);
    const category = projects.createProjectCategory(project, 'Método', 'multiselect', [
      { name: 'Survey' },
      { name: 'Caso' },
    ]);
    const [survey, caso] = optionIds(category);

    answers.setArticleCategory(article, category, `${caso},${survey}`);
    expect(rows()).toMatchObject([{ id: 1, option_ids: `${survey},${caso}` }]);
    answers.setArticleCategory(article, category, String(caso));
    expect(rows()).toMatchObject([{ id: 1, option_ids: String(caso) }]);
    answers.setArticleCategory(article, category, null);

    expect(rows()).toMatchObject([{ id: 1, option_ids: null }]);
    expect(loggedAnswers()).not.toContain('delete');
  });

  it('replaces the triggers of an earlier version, with SQL that an older SQLite can read (#270)', () => {
    installSyncSchema(db);
    const names = db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'sync_answers_%'");
    const [name] = names.pluck().all() as string[];
    db.exec(`DROP TRIGGER ${name}`);
    db.exec(`CREATE TRIGGER ${name} AFTER INSERT ON article_categories
      BEGIN UPDATE sync_category_answers AS answer SET value = 'old' WHERE answer.id = 0; END`);

    installSyncSchema(db);

    const triggers = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger'").pluck().all() as string[];
    expect(names.all()).toHaveLength(6);
    expect(triggers.filter((sql) => /UPDATE\s+\w+\s+AS\b/i.test(sql))).toEqual([]);
  });

  it('follows a text that is changed', () => {
    installSyncSchema(db);
    const category = projects.createProjectCategory(project, 'Nota', 'text');

    answers.setArticleCategory(article, category, 'reler');
    answers.setArticleCategory(article, category, 'lido');

    expect(rows()).toMatchObject([{ id: 1, value: 'lido' }]);
  });

  it('loses an option removed from the category, and goes away with the category', () => {
    installSyncSchema(db);
    const category = projects.createProjectCategory(project, 'Método', 'enum', [{ name: 'Survey' }]);
    const [survey] = optionIds(category);
    answers.setArticleCategory(article, category, String(survey));

    projects.removeProjectCategoryOption(survey);
    expect(rows()).toMatchObject([{ option_ids: null }]);
    projects.deleteProjectCategory(category);

    expect(rows()).toEqual([]);
    expect(loggedAnswers().at(-1)).toBe('delete');
  });

  it('keeps the row of an answer written with OR REPLACE', () => {
    const category = projects.createProjectCategory(project, 'Nota', 'text');
    answers.setArticleCategory(article, category, 'reler');
    installSyncSchema(db);

    run(
      'INSERT OR REPLACE INTO article_categories (article_id, category_id, value) VALUES (?, ?, ?)',
      article,
      category,
      'lido',
    );

    expect(rows()).toMatchObject([{ id: 1, value: 'lido' }]);
  });

  it('catches up, when a phone is paired again, with what changed while there was none', () => {
    const category = projects.createProjectCategory(project, 'Nota', 'text');
    answers.setArticleCategory(article, category, 'reler');
    installSyncSchema(db);
    removeSyncCapture(db);

    answers.setArticleCategory(article, category, 'lido');
    expect(rows()).toMatchObject([{ value: 'reler' }]);
    installSyncSchema(db);

    expect(rows()).toMatchObject([{ id: 1, value: 'lido' }]);
    expect(loggedAnswers()).toEqual(['insert']);
  });
});
