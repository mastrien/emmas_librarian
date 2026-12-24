// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ArticleCategoryRepository } from '../../../../core/database/ArticleCategoryRepository';
import { ProjectRepository } from '../../../../core/database/ProjectRepository';
import { LocalWorkspace } from '../../local/LocalWorkspace';
import { MemoryWorkspaceStorage } from '../../local/__tests__/fakes/MemoryWorkspaceStorage';
import { DesktopFixture } from './support/DesktopFixture';

let desktop: DesktopFixture;
let workspace: LocalWorkspace;
let answers: ArticleCategoryRepository;
let projects: ProjectRepository;
let article: number;
let method: number;
let options: number[];
let counter = 0;

beforeEach(async () => {
  desktop = new DesktopFixture();
  projects = new ProjectRepository(desktop.db);
  answers = new ArticleCategoryRepository(desktop.db);
  const project = desktop.run("INSERT INTO projects (name) VALUES ('Tese')");
  article = desktop.run(
    "INSERT INTO articles (project_id, title, authors, year) VALUES (?, 'A', 'Silva, B.', 2021)",
    project,
  );
  projects.createProjectCategory(project, 'Nota', 'text');
  method = projects.createProjectCategory(project, 'Método', 'multiselect', [
    { name: 'Survey' },
    { name: 'Caso' },
    { name: 'Outro' },
  ]);
  options = (projects.getProjectCategories(project)[1].parsedOptions ?? []).map(({ id }) => Number(id));
  const storage = new MemoryWorkspaceStorage();
  workspace = await LocalWorkspace.open({
    state: storage,
    pdfs: storage.pdfs,
    identity: storage,
    wipe: () => storage.wipe(),
    crypto: desktop.crypto,
    send: desktop.send,
    clock: { now: () => '2026-12-24T09:00:00.000Z', newUuid: () => `phone-${(counter += 1)}` },
    deviceName: 'Pixel of Ana',
  });
  await workspace.pair(await desktop.pairingText());
  await workspace.syncNow();
});

afterEach(() => desktop.close());

const NOTE = 1;
const METHOD = 2;
const answer = (category: number, value: string | null) =>
  workspace.reader.writer.setArticleCategory(1, category, value);
const onPhone = async () => (await workspace.reader.listArticleCategories(1)).map(({ value }) => value);
const onComputer = () => answers.getArticleCategories(article).map(({ value }) => value);
const waiting = () => workspace.pendingList().map(({ sign, label }) => `${sign} ${label}`);

async function decide(decision: 'apply' | 'reject'): Promise<void> {
  await workspace.syncNow();
  desktop.store[decision](desktop.store.listPending().map(({ operation }) => operation.opId));
  await workspace.syncNow();
}

describe('answering the categories on the phone', () => {
  it('shows the answer at once, and writes it on the computer only when accepted', async () => {
    await answer(NOTE, 'reler');
    await answer(METHOD, '3,1');

    expect(await onPhone()).toEqual(['reler', 'Survey, Outro']);
    expect(waiting()).toEqual(['+ Categoria · Nota, Silva 2021', '+ Categoria · Método, Silva 2021']);
    await workspace.syncNow();
    expect(onComputer()).toEqual([]);
    await decide('apply');

    expect(onComputer()).toEqual(['reler', 'Survey, Outro']);
    expect(await onPhone()).toEqual(['reler', 'Survey, Outro']);
    expect(waiting()).toEqual([]);
  });

  it('makes one change of several choices made before a sync', async () => {
    await answer(METHOD, '1');
    await answer(METHOD, '1,2');
    await answer(METHOD, '2,3');

    expect(waiting()).toHaveLength(1);
    await decide('apply');

    expect(onComputer()).toEqual(['Caso, Outro']);
  });

  it('leaves nothing to confirm when a choice is taken back before a sync', async () => {
    answers.setArticleCategory(article, method, [options[0]]);
    await workspace.syncNow();

    await answer(METHOD, '1,2');
    await answer(METHOD, '1');
    await answer(NOTE, 'reler');
    await answer(NOTE, null);

    expect(waiting()).toEqual([]);
    expect(await onPhone()).toEqual(['Survey']);
  });

  it('answers again, as a new answer, after one was taken back before a sync', async () => {
    await answer(NOTE, 'reler');
    await answer(NOTE, null);
    await answer(NOTE, 'lido');

    await decide('apply');

    expect(onComputer()).toEqual(['lido']);
  });

  it('sees no change in the same options chosen in another order', async () => {
    answers.setArticleCategory(article, method, options.slice(0, 2));
    await workspace.syncNow();

    await answer(METHOD, '2,1');

    expect(waiting()).toEqual([]);
  });

  it('makes nothing of clearing a category that was never answered', async () => {
    await answer(NOTE, null);

    expect(waiting()).toEqual([]);
  });

  it('sends a new change for a choice made after a sync carried the first', async () => {
    await answer(NOTE, 'reler');
    await workspace.syncNow();
    await answer(NOTE, 'lido');

    expect(waiting()).toHaveLength(2);
    await decide('apply');

    expect(onComputer()).toEqual(['lido']);
    expect(await onPhone()).toEqual(['lido']);
  });

  it('goes back, when refused, to what the computer has, saying what was undone by name', async () => {
    answers.setArticleCategory(article, method, [options[0]]);
    await workspace.syncNow();
    await answer(METHOD, '1,2');
    await answer(NOTE, 'reler');

    await decide('reject');

    expect(await onPhone()).toEqual(['Survey']);
    expect(workspace.undoneList()).toMatchObject([
      { label: 'Categoria · Método, Silva 2021', text: 'Survey, Caso', why: 'refused' },
      { label: 'Categoria · Nota, Silva 2021', text: 'reler', why: 'refused' },
    ]);
  });

  it('undoes a choice whose option the computer removed meanwhile', async () => {
    await answer(METHOD, '2');
    await workspace.syncNow();
    projects.removeProjectCategoryOption(options[1]);

    await decide('apply');

    expect(onComputer()).toEqual([]);
    expect(await onPhone()).toEqual([]);
    expect(workspace.undoneList()).toMatchObject([{ why: 'unfit' }]);
  });

  describe('when both devices answered it for the first time', () => {
    beforeEach(async () => {
      await answer(METHOD, '2');
      answers.setArticleCategory(article, method, [options[0]]);
      await workspace.syncNow();
    });

    it('shows one answer, the one of the phone, and edits that one', async () => {
      expect(await onPhone()).toEqual(['Caso']);

      await answer(METHOD, '2,3');

      expect(await onPhone()).toEqual(['Caso, Outro']);
    });

    it('keeps the one of the phone when accepted, and follows the computer from then on', async () => {
      await decide('apply');
      expect(onComputer()).toEqual(['Caso']);
      expect(workspace.library.rows('sync_category_answers')).toHaveLength(1);

      answers.setArticleCategory(article, method, [options[2]]);
      await workspace.syncNow();

      expect(await onPhone()).toEqual(['Outro']);
    });

    it('shows the one of the computer when refused', async () => {
      await decide('reject');

      expect(onComputer()).toEqual(['Survey']);
      expect(await onPhone()).toEqual(['Survey']);
    });
  });
});
