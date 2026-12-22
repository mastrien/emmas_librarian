// The computer's real diary repository against the phone's real library and sync (#249 review).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HistoryRepository } from '../../../../core/database/HistoryRepository';
import { LocalWorkspace } from '../../local/LocalWorkspace';
import { MemoryWorkspaceStorage } from '../../local/__tests__/fakes/MemoryWorkspaceStorage';
import { DesktopFixture } from './support/DesktopFixture';

const DATE = '2026-11-21';
let desktop: DesktopFixture;
let diary: HistoryRepository;
let counter = 0;

beforeEach(() => {
  desktop = new DesktopFixture();
  diary = new HistoryRepository(desktop.db);
  desktop.run("INSERT INTO projects (name) VALUES ('P')");
});

afterEach(() => desktop.close());

async function pairedPhone(): Promise<LocalWorkspace> {
  const storage = new MemoryWorkspaceStorage();
  const phone = await LocalWorkspace.open({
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
  return phone;
}

const pagesOn = async (phone: LocalWorkspace) => (await phone.reader.listDiary(1)).map((entry) => entry.content);

describe('a diary page the computer edits', () => {
  it('replaces the page on the phone, and what the phone then writes on it reaches the computer', async () => {
    diary.saveDiaryEntry(1, DATE, 'velha');
    const phone = await pairedPhone();
    await phone.syncNow();

    diary.saveDiaryEntry(1, DATE, 'nova do computador');
    await phone.syncNow();
    expect(await pagesOn(phone)).toEqual(['nova do computador']);

    await phone.reader.writer!.saveDiaryEntry(1, DATE, 'nova do computador e do celular');
    await phone.syncNow();
    desktop.applyAllPending();

    expect(diary.getDiaryEntry(1, DATE)?.content).toBe('nova do computador e do celular');
  });

  it('shows only the newest page when a computer not yet updated sends it as a new one', async () => {
    diary.saveDiaryEntry(1, DATE, 'velha');
    const phone = await pairedPhone();
    await phone.syncNow();

    // What the desktop did before this fix: the row goes away unrecorded and another one takes its place.
    desktop.run(
      'INSERT OR REPLACE INTO project_diary (project_id, entry_date, content) VALUES (1, ?, ?)',
      DATE,
      'nova',
    );
    await phone.syncNow();

    expect(await pagesOn(phone)).toEqual(['nova']);
  });
});
