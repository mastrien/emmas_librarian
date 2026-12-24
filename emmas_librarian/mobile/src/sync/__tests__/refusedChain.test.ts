// Several changes to one row, decided one at a time: the phone must end up saying what the computer says
// (Arca 454 and 455).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HistoryRepository } from '../../../../core/database/HistoryRepository';
import { LocalWorkspace } from '../../local/LocalWorkspace';
import { MemoryWorkspaceStorage } from '../../local/__tests__/fakes/MemoryWorkspaceStorage';
import type { ProjectWriter } from '../../reader/ProjectReader';
import { DesktopFixture } from './support/DesktopFixture';

const DATE = '2026-11-21';
let desktop: DesktopFixture;
let phone: LocalWorkspace;
let writer: Required<ProjectWriter>;

beforeEach(async () => {
  desktop = new DesktopFixture();
  desktop.run("INSERT INTO projects (name) VALUES ('P')");
  let counter = 0;
  const storage = new MemoryWorkspaceStorage();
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

const waiting = () => desktop.store.listPending().map((change) => change.operation.opId);
const refuseFirst = () => desktop.store.reject(waiting().slice(0, 1));
const onPhone = (entity: 'project_diary' | 'project_documents', column: string) =>
  phone.library.rows(entity).map((row) => row[column]);
const onComputer = (table: string, column: string) =>
  desktop.db.prepare(`SELECT ${column} FROM ${table}`).pluck().all();

describe('edits of one diary page', () => {
  const write = (text: string) => writer.saveDiaryEntry(1, DATE, text);
  const expectBothSay = (text: string) => {
    expect(onComputer('project_diary', 'content')).toEqual([text]);
    expect(onPhone('project_diary', 'content')).toEqual([text]);
    expect(phone.status().pendingChanges).toBe(0);
  };

  beforeEach(async () => {
    new HistoryRepository(desktop.db).saveDiaryEntry(1, DATE, 'original');
    await phone.syncNow();
  });

  it('go back to the text of the computer when the second was written before the first was known refused', async () => {
    await write('A');
    await phone.syncNow();
    await write('B');
    refuseFirst();
    await phone.syncNow();
    expect(onPhone('project_diary', 'content')).toEqual(['B']);

    refuseFirst();
    await phone.syncNow();

    expectBothSay('original');
  });

  it('stay as the newest one when it is accepted before the older one (Arca 480)', async () => {
    for (const text of ['A', 'B']) await write(text);
    await phone.syncNow();
    desktop.store.apply(waiting().slice(1));
    desktop.applyAllPending();

    await phone.syncNow();

    expectBothSay('B');
  });

  it('go back past two refused ones, decided one by one', async () => {
    for (const text of ['A', 'B', 'C']) await write(text);
    await phone.syncNow();

    for (let left = 3; left > 0; left -= 1) {
      refuseFirst();
      await phone.syncNow();
    }

    expectBothSay('original');
  });

  it('go back to the accepted one that stands between two refused', async () => {
    for (const text of ['A', 'B', 'C']) await write(text);
    await phone.syncNow();
    refuseFirst();
    await phone.syncNow();
    desktop.store.apply(waiting().slice(0, 1));
    await phone.syncNow();

    refuseFirst();
    await phone.syncNow();

    expectBothSay('B');
  });

  it('keep a text written again after the refused one that said the same', async () => {
    for (const text of ['A', 'B', 'A']) await write(text);
    await phone.syncNow();
    refuseFirst();
    await phone.syncNow();
    expect(onPhone('project_diary', 'content')).toEqual(['A']);

    desktop.applyAllPending();
    await phone.syncNow();

    expectBothSay('A');
  });

  it('keep that text also when all are decided at once', async () => {
    for (const text of ['A', 'B', 'A']) await write(text);
    await phone.syncNow();

    refuseFirst();
    desktop.applyAllPending();
    await phone.syncNow();

    expectBothSay('A');
  });
});

describe('a link removed on the phone, with the computer still to confirm', () => {
  const links = () => onPhone('project_documents', 'title');
  const rename = (title: string) => desktop.run('UPDATE project_documents SET title = ?', title);
  const uuid = () => phone.library.rows('project_documents')[0].uuid;

  beforeEach(async () => {
    await writer.addQuickLink(1, 'Edital', 'https://e.org');
    await phone.syncNow();
  });

  describe('that the computer has', () => {
    beforeEach(async () => {
      desktop.applyAllPending();
      await phone.syncNow();
    });

    const removeAndRename = async () => {
      phone.library.remove('project_documents', uuid());
      await phone.syncNow();
      rename('Edital 2027');
      await phone.syncNow();
    };

    it('stays removed when the computer edits it, and after the removal is accepted', async () => {
      await removeAndRename();
      expect(links()).toEqual([]);

      desktop.applyAllPending();
      await phone.syncNow();

      expect(links()).toEqual([]);
      expect(onComputer('project_documents', 'title')).toEqual([]);
    });

    it('comes back as the computer has it now when the removal is refused', async () => {
      const id = phone.library.rows('project_documents')[0].id;
      await removeAndRename();

      refuseFirst();
      await phone.syncNow();

      expect(phone.library.rows('project_documents')).toMatchObject([{ id, title: 'Edital 2027' }]);
    });

    it('comes back without a new name that was refused before', async () => {
      phone.library.update('project_documents', uuid(), { title: 'Outro' });
      phone.library.remove('project_documents', uuid());
      await phone.syncNow();
      refuseFirst();
      await phone.syncNow();

      refuseFirst();
      await phone.syncNow();

      expect(links()).toEqual(['Edital']);
    });

    it('does not come back when the computer deleted it too and the removal is refused', async () => {
      phone.library.remove('project_documents', uuid());
      await phone.syncNow();
      desktop.run('DELETE FROM project_documents');
      await phone.syncNow();

      refuseFirst();
      await phone.syncNow();

      expect(links()).toEqual([]);
    });
  });

  it('does not come back when the computer refused the link itself first', async () => {
    phone.library.remove('project_documents', uuid());
    await phone.syncNow();
    refuseFirst();
    await phone.syncNow();

    refuseFirst();
    await phone.syncNow();

    expect(links()).toEqual([]);
    expect(phone.status().pendingChanges).toBe(0);
  });
});
