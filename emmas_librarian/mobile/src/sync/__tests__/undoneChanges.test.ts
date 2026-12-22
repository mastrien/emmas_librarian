// What the phone says it undid, against the computer's real review of its changes (Arca 453).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HistoryRepository } from '../../../../core/database/HistoryRepository';
import { LocalWorkspace } from '../../local/LocalWorkspace';
import { MemoryWorkspaceStorage } from '../../local/__tests__/fakes/MemoryWorkspaceStorage';
import type { ProjectWriter } from '../../reader/ProjectReader';
import { DesktopFixture } from './support/DesktopFixture';

const DATE = '2026-11-21';
const PAGE = 'Página do diário · 21 de novembro';
let desktop: DesktopFixture;
let storage: MemoryWorkspaceStorage;
let phone: LocalWorkspace;
let writer: Required<ProjectWriter>;

beforeEach(async () => {
  desktop = new DesktopFixture();
  desktop.run("INSERT INTO projects (name) VALUES ('P')");
  desktop.run("INSERT INTO articles (project_id, title, authors, year) VALUES (1, 'T', 'Oliveira, A', 2022)");
  let counter = 0;
  storage = new MemoryWorkspaceStorage();
  phone = await LocalWorkspace.open({
    state: storage,
    pdfs: storage.pdfs,
    identity: storage,
    wipe: () => storage.wipe(),
    crypto: desktop.crypto,
    send: desktop.send,
    clock: { now: () => '2026-11-21T09:00:00.000Z', newUuid: () => `phone-${(counter += 1)}` },
    deviceName: 'Pixel of Ana',
  });
  await phone.pair(await desktop.pairingText());
  await phone.syncNow();
  writer = phone.reader.writer as Required<ProjectWriter>;
});

afterEach(() => desktop.close());

/** The computer refuses the changes at these positions of its list and applies the rest; then the phone syncs. */
async function decide(refused: number[]): Promise<void> {
  const ids = desktop.store.listPending().map((change) => change.operation.opId);
  desktop.store.reject(refused.map((position) => ids[position]));
  desktop.applyAllPending();
  await phone.syncNow();
}

const told = () => phone.undoneList().map(({ sign, label, text, why }) => [`${sign} ${label}`, text, why]);

const dismissAll = () => phone.dismissUndone(phone.undoneList().map((change) => change.id));

const pages = () => phone.library.rows('project_diary').map((row) => row.content);

describe('a marked passage with a note', () => {
  beforeEach(async () => {
    const positionData = { boundingRect: { pageNumber: 3 }, rects: [] } as never;
    await writer.addHighlight(1, { color: 'yellow', contentText: 'trecho', comment: 'minha nota', positionData });
    await phone.syncNow();
  });

  it('is told as the new mark and the new note, not as the pointer between them', async () => {
    await decide([0, 1, 2]);

    expect(told()).toEqual([
      ['+ Marcação nova · Oliveira 2022, p. 3', 'trecho', 'refused'],
      ['+ Anotação nova · Oliveira 2022', 'minha nota', 'refused'],
    ]);
  });

  it('tells only the note when the mark was applied', async () => {
    await decide([1]);

    expect(told()).toEqual([['+ Anotação nova · Oliveira 2022', 'minha nota', 'refused']]);
    expect(phone.library.rows('highlights')).toHaveLength(1);
  });

  it('says nothing of the pointer when it is decided after the computer deleted the mark', async () => {
    const [mark, note] = desktop.store.listPending().map((change) => change.operation.opId);
    desktop.store.apply([mark, note]);
    desktop.run('UPDATE annotations SET highlight_id = NULL');
    desktop.run('DELETE FROM highlights');
    await phone.syncNow();
    expect(phone.library.rows('highlights')).toEqual([]);

    await decide([0]);

    expect(phone.status().pendingChanges).toBe(0);
    expect(told()).toEqual([]);
  });

  it('says the mark was refused when only it was, though its pointer merely did not fit', async () => {
    await decide([0]);

    expect(told()[0]).toEqual(['+ Marcação nova · Oliveira 2022, p. 3', 'trecho', 'refused']);
  });
});

describe('a new diary page', () => {
  beforeEach(async () => {
    await writer.saveDiaryEntry(1, DATE, 'um');
    await phone.syncNow();
  });

  it('is told once, as new, with its latest text, though its edit was not refused', async () => {
    await writer.saveDiaryEntry(1, DATE, 'um dois');
    await phone.syncNow();

    await decide([0]);

    expect(told()).toEqual([[`+ ${PAGE}`, 'um dois', 'refused']]);
  });

  it('is told with the edit that still waits, and not again when the computer decides that one', async () => {
    await writer.saveDiaryEntry(1, DATE, 'um dois três');
    desktop.store.reject(desktop.store.listPending().map((change) => change.operation.opId));
    await phone.syncNow();

    expect(pages()).toEqual([]);
    expect(told()).toEqual([[`+ ${PAGE}`, 'um dois três', 'refused']]);
    dismissAll();
    await phone.syncNow();
    await decide([]);
    expect(phone.status().pendingChanges).toBe(0);
    expect(told()).toEqual([]);
  });

  it('is never missing from the phone in a saved copy that does not tell it', async () => {
    const saved: [number, number][] = [];
    const save = storage.save.bind(storage);
    storage.save = async (state) => {
      saved.push([state.rows.project_diary.length, state.undone?.length ?? 0]);
      await save(state);
    };

    await decide([0]);

    expect(saved).toContainEqual([0, 1]);
    expect(saved).not.toContainEqual([0, 0]);
  });
});

describe('edits of a page of the computer', () => {
  let diary: HistoryRepository;

  beforeEach(async () => {
    diary = new HistoryRepository(desktop.db);
    diary.saveDiaryEntry(1, DATE, 'velha');
    await phone.syncNow();
    await writer.saveDiaryEntry(1, DATE, 'um');
    await writer.saveDiaryEntry(1, DATE, 'um dois');
    await phone.syncNow();
  });

  it('are one line with the latest text when all are refused', async () => {
    await decide([0, 1]);

    expect(pages()).toEqual(['velha']);
    expect(told()).toEqual([[`~ ${PAGE}`, 'um dois', 'refused']]);
  });

  it('are not told when only the older one was refused: the page says what the person left there', async () => {
    await decide([0]);

    expect(pages()).toEqual(['um dois']);
    expect(told()).toEqual([]);
  });

  it('are told though another new page was refused before', async () => {
    await writer.saveDiaryEntry(1, '2026-11-20', 'outra');
    await phone.syncNow();
    const other = desktop.store.listPending().find((change) => change.operation.kind === 'insert')!;
    desktop.store.reject([other.operation.opId]);
    await phone.syncNow();
    dismissAll();
    diary.deleteDiaryEntry(1, DATE);
    await phone.syncNow();
    expect(pages()).toEqual([]);

    await decide([]);

    expect(told()).toEqual([[`~ ${PAGE}`, 'um dois', 'unfit']]);
  });

  it.each([
    ['older', 0],
    ['newer', 1],
  ])('are told once, with the latest text, when the page is gone and the %s is refused first', async (_, first) => {
    diary.deleteDiaryEntry(1, DATE);
    await phone.syncNow();
    desktop.store.reject([desktop.store.listPending()[first].operation.opId]);
    await phone.syncNow();
    expect(told()).toEqual([[`~ ${PAGE}`, 'um dois', 'refused']]);

    dismissAll();
    await decide([0]);

    expect(phone.status().pendingChanges).toBe(0);
    expect(told()).toEqual([]);
  });

  it('are told again when an older text came back and was lost with the page', async () => {
    desktop.store.reject([desktop.store.listPending()[1].operation.opId]);
    await phone.syncNow();
    expect(pages()).toEqual(['um']);
    expect(told()).toEqual([[`~ ${PAGE}`, 'um dois', 'refused']]);
    dismissAll();
    diary.deleteDiaryEntry(1, DATE);
    await phone.syncNow();

    await decide([0]);

    expect(told()).toEqual([[`~ ${PAGE}`, 'um', 'refused']]);
  });

  it('are told as not fitting when the computer deleted the page meanwhile', async () => {
    diary.deleteDiaryEntry(1, DATE);

    await decide([]);

    expect(told()).toEqual([[`~ ${PAGE}`, 'um dois', 'unfit']]);
  });
});

describe('a quick access link', () => {
  const link = () => phone.library.rows('project_documents')[0];

  beforeEach(async () => {
    await writer.addQuickLink(1, 'Edital', 'https://e.org');
    await phone.syncNow();
  });

  it('keeps its name and address when refused after being renamed', async () => {
    phone.library.update('project_documents', link().uuid, { title: 'Edital novo' });
    await phone.syncNow();

    await decide([0, 1]);

    expect(told()).toEqual([['+ Link novo · Edital novo', 'https://e.org', 'refused']]);
  });

  it('is told as back, with no text lost, when its removal is refused', async () => {
    await decide([]);
    phone.library.remove('project_documents', link().uuid);
    await phone.syncNow();

    await decide([0]);

    expect(link().title).toBe('Edital');
    expect(told()).toEqual([['− Excluir link · Edital', null, 'refused']]);
  });

  it('is not told when the person had already removed it', async () => {
    phone.library.remove('project_documents', link().uuid);
    await phone.syncNow();

    await decide([0, 1]);

    expect(told()).toEqual([]);
  });

  it('is not told when a new name is refused but its removal applied', async () => {
    await decide([]);
    phone.library.update('project_documents', link().uuid, { title: 'Outro' });
    phone.library.remove('project_documents', link().uuid);
    await phone.syncNow();

    await decide([0]);

    expect(phone.library.rows('project_documents')).toEqual([]);
    expect(told()).toEqual([]);
  });

  it('does not give as lost an address that stands, when only the name was refused', async () => {
    await decide([]);
    phone.library.update('project_documents', link().uuid, { title: 'Outro' });
    phone.library.update('project_documents', link().uuid, { url: 'https://novo.org' });
    await phone.syncNow();

    await decide([0]);

    expect(link()).toMatchObject({ title: 'Edital', url: 'https://novo.org' });
    expect(told()).toEqual([['~ Link alterado · Outro', null, 'refused']]);
  });

  it('tells only the name when only that was refused', async () => {
    await decide([]);
    phone.library.update('project_documents', link().uuid, { title: 'Outro' });
    await phone.syncNow();

    await decide([0]);

    expect(told()).toEqual([['~ Link alterado · Outro', null, 'refused']]);
  });
});
