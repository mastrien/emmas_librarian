import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { ArticleCategoryRepository } from '../../database/ArticleCategoryRepository';
import { ProjectRepository } from '../../database/ProjectRepository';
import { ChangeLog } from '../ChangeLog';
import type { RowFields, SyncOperation } from '../operations';
import { PendingChangeStore } from '../PendingChangeStore';
import { RowExporter } from '../RowExporter';
import { installSyncSchema } from '../syncSchema';

const SCHEMA = fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8');

let db: Database.Database;
let log: ChangeLog;
let store: PendingChangeStore;
let projects: ProjectRepository;
let answers: ArticleCategoryRepository;
let project: number;
let article: number;
let counter = 0;

const run = (sql: string, ...params: (string | number)[]): number =>
  Number(db.prepare(sql).run(...params).lastInsertRowid);

beforeEach(() => {
  db = new Database(':memory:');
  db.exec(SCHEMA);
  db.exec('PRAGMA foreign_keys = ON');
  installSyncSchema(db);
  log = new ChangeLog(db);
  store = new PendingChangeStore(db, log, new RowExporter(db, log));
  projects = new ProjectRepository(db);
  answers = new ArticleCategoryRepository(db);
  project = run("INSERT INTO projects (name) VALUES ('Tese')");
  article = run("INSERT INTO articles (project_id, title) VALUES (?, 'Stress')", project);
});

afterEach(() => db.close());

const category = (type: string, ...options: string[]): number =>
  projects.createProjectCategory(
    project,
    'Método',
    type,
    options.map((name) => ({ name })),
  );
const optionIds = (id: number): number[] =>
  (projects.getProjectCategories(project).find((each) => each.id === id)?.parsedOptions ?? []).map((o) => Number(o.id));
const optionUuids = (id: number): string[] => optionIds(id).map((each) => log.uuidOf('project_category_options', each));
const here = () => answers.getArticleCategories(article).map(({ value }) => value);

function operation(kind: SyncOperation['kind'], uuid: string, fields: RowFields | null): SyncOperation {
  counter += 1;
  const changedAt = '2026-12-24T09:00:00Z';
  return { opId: `op-${counter}`, deviceId: 'phone', entity: 'sync_category_answers', uuid, kind, fields, changedAt };
}

const newAnswer = (id: number, columns: RowFields, uuid = 'phone-answer'): SyncOperation =>
  operation('insert', uuid, {
    article_id: log.uuidOf('articles', article),
    category_id: log.uuidOf('project_categories', id),
    value: null,
    option_ids: null,
    ...columns,
  });

function applied(...operations: SyncOperation[]) {
  store.stage(operations);
  return store.apply(operations.map(({ opId }) => opId));
}

describe('an answer a phone gave, accepted on the computer', () => {
  it('writes a text, changes it and clears it', () => {
    const note = category('text');

    expect(applied(newAnswer(note, { value: 'reler' }))).toMatchObject([{ status: 'applied' }]);
    expect(here()).toEqual(['reler']);
    applied(operation('update', 'phone-answer', { value: 'lido' }));
    expect(here()).toEqual(['lido']);
    applied(operation('update', 'phone-answer', { value: null }));

    expect(here()).toEqual([]);
  });

  it('chooses options by their identity, also when one is named like the id of another', () => {
    const method = category('multiselect', '2', 'Survey', 'Caso');
    const [, survey, caso] = optionUuids(method);
    expect(optionIds(method)[1]).toBe(2);

    applied(newAnswer(method, { option_ids: `${survey},${caso}` }));

    expect(here()).toEqual(['Survey, Caso']);
  });

  it('takes the place of the answer the article already had, under the identity the phone gave', () => {
    const method = category('enum', 'Survey', 'Caso');
    const [survey] = optionIds(method);
    answers.setArticleCategory(article, method, [survey]);

    applied(newAnswer(method, { option_ids: optionUuids(method)[1] }));

    expect(here()).toEqual(['Caso']);
    expect(log.localIdOf('sync_category_answers', 'phone-answer')).toBe(1);
  });

  it('sends the answer back to the phone as it ended up', () => {
    const note = category('text');
    const before = log.latestSeq();

    applied(newAnswer(note, { value: 'reler' }));

    expect(log.readSince(before)).toMatchObject([
      { entity: 'sync_category_answers', uuid: 'phone-answer', kind: 'update' },
    ]);
  });

  it.each([
    ['a text for what is a list now', 'enum', { value: 'reler' }, 'is now of type "enum"'],
    ['options for what is a text now', 'text', { option_ids: 'x' }, 'is now of type "text"'],
    ['a text for what is yes or no now', 'boolean', { value: 'reler' }, 'is now of type "boolean"'],
    ['an option this computer does not know', 'enum', { option_ids: 'gone' }, 'does not exist any more'],
  ])('skips %s, and keeps what was there', (_name, type, columns, reason) => {
    const changed = category(type, 'Survey');

    expect(applied(newAnswer(changed, columns))).toMatchObject([
      { status: 'skipped', reason: expect.stringContaining(reason) },
    ]);
    expect(here()).toEqual([]);
  });

  it('skips a choice whose option was removed meanwhile, instead of taking only the others', () => {
    const method = category('multiselect', 'Survey', 'Caso');
    const uuids = optionUuids(method);
    projects.removeProjectCategoryOption(optionIds(method)[1]);

    expect(applied(newAnswer(method, { option_ids: uuids.join(',') }))).toMatchObject([{ status: 'skipped' }]);
    expect(here()).toEqual([]);
  });

  it('skips the answer of a category or an article that is gone', () => {
    const note = category('text');
    const first = newAnswer(note, { value: 'a' });
    const second = newAnswer(note, { value: 'b' }, 'other');
    projects.deleteProjectCategory(note);
    expect(applied(first)).toMatchObject([{ status: 'skipped' }]);
    run('DELETE FROM articles WHERE id = ?', article);

    expect(applied(second)).toMatchObject([
      { status: 'skipped', reason: expect.stringContaining('does not exist on this computer') },
    ]);
  });

  it('skips a deletion and a repeated creation', () => {
    const note = category('text');
    applied(newAnswer(note, { value: 'reler' }));

    expect(applied(operation('delete', 'phone-answer', null))).toMatchObject([{ status: 'skipped' }]);
    expect(applied(newAnswer(note, { value: 'outra' }))).toMatchObject([{ status: 'skipped' }]);
    expect(here()).toEqual(['reler']);
  });

  it('accepts yes, no and nothing in a yes or no category', () => {
    const read = category('boolean');

    applied(newAnswer(read, { value: 'false' }));

    expect(here()).toEqual(['false']);
    expect(applied(operation('update', 'phone-answer', { value: null }))).toMatchObject([{ status: 'applied' }]);
  });
});

describe('an answer a phone gave, in the review list', () => {
  const reviewed = (...operations: SyncOperation[]) => {
    store.stage(operations);
    return store.listPending().map(({ answer }) => answer);
  };

  it('names the category, the article and the options, and what is here now', () => {
    const method = category('multiselect', 'Survey', 'Caso');
    answers.setArticleCategory(article, method, [optionIds(method)[0]]);

    expect(reviewed(newAnswer(method, { option_ids: optionUuids(method).join(',') }))).toEqual([
      { article: 'Stress', category: 'Método', now: 'Survey', sent: 'Survey, Caso' },
    ]);
    expect(store.listPending()[0].current).toMatchObject({ option_ids: optionUuids(method)[0] });
  });

  it('says yes or no in words, and null for a cleared answer', () => {
    const read = category('boolean');
    answers.setArticleCategory(article, read, 'true');
    const uuid = log.uuidOf('sync_category_answers', 1);

    expect(reviewed(operation('update', uuid, { value: 'false' }), operation('update', uuid, { value: null }))).toEqual(
      [
        { article: 'Stress', category: 'Método', now: 'Sim', sent: 'Não' },
        { article: 'Stress', category: 'Método', now: 'Sim', sent: null },
      ],
    );
  });

  it('names a change by the answer it follows, and an article that still waits too', () => {
    const note = category('text');
    const made = newAnswer(note, { article_id: 'phone-article', value: 'a' });
    const paper: SyncOperation = {
      ...operation('insert', 'phone-article', {
        project_id: log.uuidOf('projects', project),
        title: 'Do celular',
        status: 'new',
      }),
      entity: 'articles',
    };

    expect(reviewed(paper, made, operation('update', 'phone-answer', { value: 'b' }))).toEqual([
      null,
      { article: 'Do celular', category: 'Método', now: null, sent: 'a' },
      { article: 'Do celular', category: 'Método', now: null, sent: 'b' },
    ]);
  });

  it('says what is gone instead of showing an identity', () => {
    const method = category('enum', 'Survey');
    const [survey] = optionUuids(method);
    const operations = [newAnswer(method, { option_ids: survey })];
    projects.removeProjectCategoryOption(optionIds(method)[0]);
    expect(reviewed(...operations)).toMatchObject([{ sent: 'opção removida' }]);

    projects.deleteProjectCategory(method);
    expect(store.listPending()[0].answer).toMatchObject({ category: 'categoria removida' });
  });
});
