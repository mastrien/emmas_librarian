import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { keepDiaryVersion } from '../diaryVersions';

const SCHEMA = fs.readFileSync(path.join(__dirname, '../schema.sql'), 'utf8');

let db: Database.Database;

beforeEach(() => {
  db = new Database(':memory:');
  db.exec(SCHEMA);
  db.prepare("INSERT INTO projects (id, name) VALUES (1, 'Review')").run();
});

afterEach(() => db.close());

describe('keepDiaryVersion', () => {
  it('keeps the ten latest texts of a page', () => {
    for (let n = 1; n <= 12; n += 1) keepDiaryVersion(db, 1, '2026-11-21', `v${n}`);

    const kept = db.prepare('SELECT content FROM project_diary_history ORDER BY id').all() as { content: string }[];
    expect(kept.map((row) => row.content)).toEqual(Array.from({ length: 10 }, (_, i) => `v${i + 3}`));
  });
});
