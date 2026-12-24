import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { diaryPageOfDay } from '../diaryPageOfDay';

const SCHEMA = fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8');
let db: Database.Database;

beforeEach(() => {
  db = new Database(':memory:');
  db.exec(SCHEMA);
  db.exec("INSERT INTO projects (id, name) VALUES (1, 'P'), (2, 'Q')");
  db.exec("INSERT INTO project_diary (id, project_id, entry_date, content) VALUES (7, 1, '2026-11-21', 'page')");
});

afterEach(() => db.close());

describe('diaryPageOfDay', () => {
  it('finds the page of that project and day', () => {
    expect(diaryPageOfDay(db, 1, '2026-11-21')).toEqual({ id: 7, content: 'page' });
  });

  it.each([
    ['another day', 1, '2026-11-22'],
    ['another project', 2, '2026-11-21'],
    ['a project this computer does not have', undefined, '2026-11-21'],
  ])('finds none for %s', (_label, projectId, day) => {
    expect(diaryPageOfDay(db, projectId, day)).toBeUndefined();
  });
});
