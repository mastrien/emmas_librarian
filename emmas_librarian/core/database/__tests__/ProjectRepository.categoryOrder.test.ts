// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { ProjectRepository } from '../ProjectRepository';

describe('the order of a project’s categories (Arca 202), against real SQLite', () => {
  let db: Database.Database;
  let repo: ProjectRepository;
  let projectId: number;

  const add = (name: string, project = projectId) => repo.createProjectCategory(project, name, 'text');
  const names = (project = projectId) => repo.getProjectCategories(project).map((c) => c.name);

  beforeEach(() => {
    db = new Database(':memory:');
    db.exec(fs.readFileSync(path.join(__dirname, '../schema.sql'), 'utf-8'));
    repo = new ProjectRepository(db);
    projectId = repo.createProject('Tese').id;
  });

  afterEach(() => db.close());

  it('lists them as dragged, and a new one after them', () => {
    const [a, b, c] = [add('A'), add('B'), add('C')];

    repo.reorderProjectCategories(projectId, [c, a, b]);
    add('D');

    expect(names()).toEqual(['C', 'A', 'B', 'D']);
  });

  it('leaves another project’s categories alone', () => {
    const other = repo.createProject('Outra').id;
    const [x, y] = [add('X', other), add('Y', other)];

    repo.reorderProjectCategories(projectId, [y, x]);

    expect(names(other)).toEqual(['X', 'Y']);
  });
});
