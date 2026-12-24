// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ArticleCategoryRepository } from '../../../../core/database/ArticleCategoryRepository';
import { ProjectRepository } from '../../../../core/database/ProjectRepository';
import { installSyncSchema, removeSyncCapture } from '../../../../core/sync/syncSchema';
import { LocalWorkspace, type WorkspaceEnvironment } from '../../local/LocalWorkspace';
import { MemoryWorkspaceStorage } from '../../local/__tests__/fakes/MemoryWorkspaceStorage';
import { DesktopFixture } from './support/DesktopFixture';

let desktop: DesktopFixture;
let storage: MemoryWorkspaceStorage;
let projects: ProjectRepository;
let answers: ArticleCategoryRepository;
let project: number;
let article: number;
let counter = 0;

const environment = (): WorkspaceEnvironment => ({
  state: storage,
  pdfs: storage.pdfs,
  identity: storage,
  wipe: () => storage.wipe(),
  crypto: desktop.crypto,
  send: desktop.send,
  clock: { now: () => '2026-12-23T09:00:00.000Z', newUuid: () => `phone-${(counter += 1)}` },
  deviceName: 'Pixel of Ana',
});

beforeEach(() => {
  desktop = new DesktopFixture();
  storage = new MemoryWorkspaceStorage();
  projects = new ProjectRepository(desktop.db);
  answers = new ArticleCategoryRepository(desktop.db);
  // The phone numbers its rows by itself: another project first, so that its ids are not the computer's.
  projects.createProjectCategory(desktop.run("INSERT INTO projects (name) VALUES ('Outro')"), 'De outro', 'text');
  project = desktop.run("INSERT INTO projects (name) VALUES ('Tese')");
  article = desktop.run("INSERT INTO articles (project_id, title) VALUES (?, 'A')", project);
});

afterEach(() => desktop.close());

async function pairedWorkspace(): Promise<LocalWorkspace> {
  const workspace = await LocalWorkspace.open(environment());
  await workspace.pair(await desktop.pairingText());
  return workspace;
}

/** What the phone shows of the article: category name and value, in the order of the project's categories. */
async function shown(workspace: LocalWorkspace): Promise<[string, string | undefined][]> {
  const phoneProject = workspace.library.rows('projects').find((row) => row.name === 'Tese');
  const values = await workspace.reader.listArticleCategories(1);
  const categories = await workspace.reader.listCategories(Number(phoneProject?.id));
  return categories.map((category) => [
    category.name,
    values.find((value) => value.category_id === category.id)?.value,
  ]);
}

const idOfOption = (category: number, name: string): string =>
  String(
    projects
      .getProjectCategories(project)
      .find(({ id }) => id === category)
      ?.parsedOptions?.find((option) => option.name === name)?.id,
  );

describe('the categories of the computer on the phone', () => {
  it('shows them in the dragged order, with the options and what the article has', async () => {
    const note = projects.createProjectCategory(project, 'Nota', 'text');
    const method = projects.createProjectCategory(project, 'Método', 'multiselect', [
      { name: 'Survey' },
      { name: 'Caso' },
      { name: 'Outro' },
    ]);
    projects.reorderProjectCategories(project, [method, note]);
    answers.setArticleCategory(article, note, 'reler');
    answers.setArticleCategory(article, method, `${idOfOption(method, 'Outro')},${idOfOption(method, 'Survey')}`);
    const workspace = await pairedWorkspace();

    await workspace.syncNow();

    expect(await shown(workspace)).toEqual([
      ['Método', 'Survey, Outro'],
      ['Nota', 'reler'],
    ]);
    const phoneProject = workspace.library.rows('projects').find((row) => row.name === 'Tese');
    const [first] = await workspace.reader.listCategories(Number(phoneProject?.id));
    expect(first.parsedOptions?.map(({ name }) => name)).toEqual(['Survey', 'Caso', 'Outro']);
  });

  it('follows what changes on the computer: another choice, a cleared one, a removed option and category', async () => {
    const note = projects.createProjectCategory(project, 'Nota', 'text');
    const method = projects.createProjectCategory(project, 'Método', 'enum', [{ name: 'Survey' }, { name: 'Caso' }]);
    answers.setArticleCategory(article, note, 'reler');
    answers.setArticleCategory(article, method, idOfOption(method, 'Survey'));
    const workspace = await pairedWorkspace();
    await workspace.syncNow();

    answers.setArticleCategory(article, note, null);
    answers.setArticleCategory(article, method, idOfOption(method, 'Caso'));
    await workspace.syncNow();
    expect(await shown(workspace)).toEqual([
      ['Nota', undefined],
      ['Método', 'Caso'],
    ]);

    projects.removeProjectCategoryOption(Number(idOfOption(method, 'Caso')));
    projects.deleteProjectCategory(note);
    await workspace.syncNow();
    expect(await shown(workspace)).toEqual([['Método', undefined]]);
  });

  it('keeps the order of what was made while no phone was paired (#269 review)', async () => {
    const method = projects.createProjectCategory(project, 'Método', 'enum', [{ name: 'Survey' }, { name: 'Caso' }]);
    const before = await pairedWorkspace();
    await before.syncNow();
    await before.unpair();
    removeSyncCapture(desktop.db);
    projects.addProjectCategoryOption(method, 'Outro');
    projects.createProjectCategory(project, 'Nota', 'text');
    installSyncSchema(desktop.db);
    const workspace = await pairedWorkspace();

    await workspace.syncNow();

    const phoneProject = workspace.library.rows('projects').find((row) => row.name === 'Tese');
    const categories = await workspace.reader.listCategories(Number(phoneProject?.id));
    expect(categories.map(({ name }) => name)).toEqual(['Método', 'Nota']);
    expect(categories[0].parsedOptions?.map(({ name }) => name)).toEqual(['Survey', 'Caso', 'Outro']);
  });

  it.each([
    ['text', 'lido', 'lido'],
    ['boolean', 'true', 'true'],
    ['text', null, 'Survey'],
  ] as const)('shows, after a list became %s answered with %s, what the computer shows', async (type, answer, text) => {
    const category = projects.createProjectCategory(project, 'Lista', 'enum', [{ name: 'Survey' }]);
    answers.setArticleCategory(article, category, idOfOption(category, 'Survey'));
    projects.updateProjectCategory(category, 'Lista', type);
    if (answer) answers.setArticleCategory(article, category, answer);
    const workspace = await pairedWorkspace();

    await workspace.syncNow();

    expect(answers.getArticleCategories(article)[0].value).toBe(text);
    expect(await shown(workspace)).toEqual([['Lista', text]]);
  });

  it('brings them to a phone whose copy was saved before categories were part of the sync', async () => {
    const first = await pairedWorkspace();
    await first.syncNow();
    const saved = structuredClone(first.library.state) as unknown as {
      rows: { [entity: string]: unknown };
      nextId: { [entity: string]: unknown };
    };
    for (const entity of ['project_categories', 'project_category_options', 'sync_category_answers']) {
      delete saved.rows[entity];
      delete saved.nextId[entity];
    }
    await storage.save(saved as unknown as LocalWorkspace['library']['state']);
    answers.setArticleCategory(article, projects.createProjectCategory(project, 'Nota', 'text'), 'reler');

    const reopened = await LocalWorkspace.open(environment());
    expect(await reopened.reader.listCategories(1)).toEqual([]);
    await reopened.syncNow();

    expect(await shown(reopened)).toEqual([['Nota', 'reler']]);
  });
});
