// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DesktopFixture } from '../../sync/__tests__/support/DesktopFixture';
import { LocalWorkspace, type WorkspaceEnvironment } from '../LocalWorkspace';
import { MemoryWorkspaceStorage } from './fakes/MemoryWorkspaceStorage';

let desktop: DesktopFixture;
let storage: MemoryWorkspaceStorage;
let counter = 0;

const environment = (): WorkspaceEnvironment => ({
  state: storage,
  pdfs: storage.pdfs,
  identity: storage,
  wipe: () => storage.wipe(),
  crypto: desktop.crypto,
  send: network.send,
  clock: { now: () => '2026-11-21T09:00:00.000Z', newUuid: () => `phone-${(counter += 1)}` },
  deviceName: 'Pixel of Ana',
});

/** The network between the two: only the address the computer has now answers. */
const network = {
  computerAt: '192.168.0.10:47811' as string | null,
  /** While set, what the computer answered waits for it on the way back. */
  hold: null as Promise<void> | null,
  /** Which calls `hold` stops, by the end of their address; the empty text stops them all. */
  holdAt: '',
  /** The last call made. */
  lastCall: '',
  /** While set, what every address answers instead of the computer. */
  answer: null as Response | null,
  send: (async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    network.lastCall = String(url);
    const reply = await network.reach(url, init).catch((error: unknown) => error as Error);
    if (String(url).endsWith(network.holdAt)) await network.hold;
    if (reply instanceof Error) throw reply;
    return reply;
  }) as typeof fetch,
  reach: async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    if (network.answer) return network.answer;
    if (new URL(String(url)).host !== network.computerAt) throw new TypeError('Host unreachable');
    return desktop.send(url, init);
  },
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  desktop = new DesktopFixture();
  storage = new MemoryWorkspaceStorage();
  counter = 0;
  network.computerAt = '192.168.0.10:47811';
  network.answer = null;
  network.hold = null;
  network.holdAt = '';
  network.lastCall = '';
});

afterEach(() => desktop.close());

async function pairedWorkspace(): Promise<LocalWorkspace> {
  const workspace = await LocalWorkspace.open(environment());
  await workspace.pair(await desktop.pairingText());
  return workspace;
}

/** Paired and synced with a computer that has one article, with its PDF. */
async function syncedWithPdf(): Promise<LocalWorkspace> {
  const project = desktop.run("INSERT INTO projects (name) VALUES ('P')");
  const article = desktop.run('INSERT INTO articles (project_id, title) VALUES (?, ?)', project, 'A');
  desktop.pdfs.set(desktop.log.uuidOf('articles', article), new Uint8Array([37]));
  const workspace = await pairedWorkspace();
  await workspace.syncNow();
  return workspace;
}

/** Keeps the computer's answers to that step on the way, until the function it returns is called. */
function holdAnswers(step: string): () => void {
  let release = (): void => undefined;
  network.hold = new Promise<void>((resolve) => (release = resolve));
  network.holdAt = step;
  network.lastCall = '';
  return release;
}

describe('LocalWorkspace', () => {
  it('starts empty and unpaired, and can already hold projects of its own', async () => {
    const workspace = await LocalWorkspace.open(environment());
    expect(workspace.isPaired()).toBe(false);
    await workspace.reader.writer.createProject('Ideas');
    expect(await workspace.reader.listProjects()).toMatchObject([{ name: 'Ideas', origin: 'own' }]);
  });

  it('pairs, syncs, and shows the computer’s library', async () => {
    desktop.run("INSERT INTO projects (name) VALUES ('From the computer')");
    const workspace = await pairedWorkspace();
    await workspace.syncNow();
    expect(await workspace.reader.listProjects()).toMatchObject([{ name: 'From the computer', origin: 'synced' }]);
    expect(workspace.status()).toMatchObject({
      pairedTo: 'Pixel of Ana',
      lastSyncAt: '2026-11-21T09:00:00.000Z',
      lastError: null,
    });
  });

  it('keeps what it has after the app is closed and opened again', async () => {
    desktop.run("INSERT INTO projects (name) VALUES ('Persisted')");
    const first = await pairedWorkspace();
    await first.syncNow();
    await flush();

    const reopened = await LocalWorkspace.open(environment());

    expect(reopened.isPaired()).toBe(true);
    expect(await reopened.reader.listProjects()).toMatchObject([{ name: 'Persisted' }]);
  });

  it('keeps an offline change across a restart, still waiting for the computer', async () => {
    desktop.run("INSERT INTO projects (name) VALUES ('P')");
    const first = await pairedWorkspace();
    await first.syncNow();
    await first.reader.writer.saveDiaryEntry(1, '2026-11-21', 'offline page');
    await flush();

    const reopened = await LocalWorkspace.open(environment());

    expect(reopened.status().pendingChanges).toBe(1);
    await reopened.syncNow();
    expect(desktop.store.listPending()).toHaveLength(1);
  });

  it('records the error of a sync that failed on the network', async () => {
    const paired = await pairedWorkspace();
    await flush();
    const broken: WorkspaceEnvironment = {
      ...environment(),
      send: (async () => {
        throw new Error('network unreachable');
      }) as typeof fetch,
    };
    const offline = await LocalWorkspace.open(broken);
    await expect(offline.syncNow()).rejects.toThrow('O computador não respondeu em 192.168.0.10:47811');
    expect(offline.status()).toMatchObject({
      lastError: expect.stringContaining('O computador não respondeu'),
      unreachable: true,
    });
    expect(paired.isPaired()).toBe(true);
  });

  it('forgets the failure of the pairing before, once unpaired', async () => {
    const workspace = await pairedWorkspace();
    network.computerAt = null;
    await expect(workspace.syncNow()).rejects.toThrow();

    await workspace.unpair();

    expect(workspace.status()).toMatchObject({ lastError: null, unreachable: false, address: null });
  });

  it.each([
    ['a sync', '/round', (workspace: LocalWorkspace) => workspace.syncNow()],
    ['the greeting of a sync', '/hello', (workspace: LocalWorkspace) => workspace.syncNow()],
    ['another address', '/round', (workspace: LocalWorkspace) => workspace.moveTo('192.168.0.10:47811')],
    ['a PDF', '/pdf', (workspace: LocalWorkspace) => workspace.downloadPdf(1)],
  ])('keeps nothing of %s (%s) answered after the person unpaired (Arca 479)', async (_label, step, ask) => {
    const workspace = await syncedWithPdf();
    desktop.run("INSERT INTO projects (name) VALUES ('Novo')");
    const answer = holdAnswers(step);

    const asked = expect(ask(workspace)).rejects.toThrow('despareado');
    await vi.waitFor(() => expect(network.lastCall).toMatch(step));
    await workspace.unpair();
    answer();
    await asked;
    await flush();

    expect(workspace.library.rows('projects')).toEqual([]);
    expect(await storage.load()).toBeNull();
    expect(await storage.pdfs.uuids()).toEqual(new Set());
    expect(network.lastCall).toMatch(step); // nothing more was sent
    expect(workspace.status()).toMatchObject({ pairedTo: null, lastSyncAt: null, lastError: null, syncing: false });
  });

  it.each([
    ['a sync', '/round', (workspace: LocalWorkspace) => workspace.syncNow()],
    ['a PDF', '/pdf', (workspace: LocalWorkspace) => workspace.downloadPdf(1)],
  ])('keeps nothing of %s (%s) asked in the pairing before this one', async (_label, step, ask) => {
    const workspace = await syncedWithPdf();
    desktop.run("INSERT INTO projects (name) VALUES ('Novo')");
    const answer = holdAnswers(step);

    const asked = expect(ask(workspace)).rejects.toThrow('despareado');
    await vi.waitFor(() => expect(network.lastCall).toMatch(step));
    await workspace.unpair();
    await workspace.pair(await desktop.pairingText());
    answer();
    await asked;

    expect(workspace.library.rows('projects')).toEqual([]);
    expect(await storage.pdfs.uuids()).toEqual(new Set());
    expect(workspace.isPaired()).toBe(true);
  });

  it('shows no failure of a sync that ends after the person unpaired', async () => {
    const workspace = await pairedWorkspace();
    network.computerAt = null;
    const sync = workspace.syncNow().catch(() => undefined);

    await workspace.unpair();
    await sync;

    expect(workspace.status()).toMatchObject({ pairedTo: null, lastError: null });
  });

  it('refuses to sync before pairing, saying how to pair', async () => {
    const workspace = await LocalWorkspace.open(environment());
    await expect(workspace.syncNow()).rejects.toThrow('read the QR code');
  });

  it('downloads the PDF of an article and keeps it for offline reading', async () => {
    const project = desktop.run("INSERT INTO projects (name) VALUES ('P')");
    const article = desktop.run('INSERT INTO articles (project_id, title) VALUES (?, ?)', project, 'A');
    desktop.pdfs.set(desktop.log.uuidOf('articles', article), new Uint8Array([37, 80, 68, 70]));
    const workspace = await pairedWorkspace();
    await workspace.syncNow();

    expect(await workspace.downloadPdf(1)).toBe(true);
    expect(Array.from((await workspace.reader.readPdf(1)) ?? [])).toEqual([37, 80, 68, 70]);
  });

  it('says false when the computer has no PDF for the article', async () => {
    const project = desktop.run("INSERT INTO projects (name) VALUES ('P')");
    desktop.run('INSERT INTO articles (project_id, title) VALUES (?, ?)', project, 'No PDF');
    const workspace = await pairedWorkspace();
    await workspace.syncNow();
    expect(await workspace.downloadPdf(1)).toBe(false);
  });

  it('tells what unpairing would lose, then forgets everything', async () => {
    desktop.run("INSERT INTO projects (name) VALUES ('P')");
    const workspace = await pairedWorkspace();
    await workspace.syncNow();
    await workspace.reader.writer.saveDiaryEntry(1, '2026-11-21', 'unsent');
    await workspace.reader.writer.createProject('Mine');
    expect(workspace.lossesOnUnpair()).toEqual({ pendingChanges: 1, ownProjects: 1 });

    await workspace.unpair();

    expect(workspace.isPaired()).toBe(false);
    expect(await workspace.reader.listProjects()).toEqual([]);
    expect(storage.identity).toBeNull();
  });

  it('tells the screens when a sync starts and ends', async () => {
    const workspace = await pairedWorkspace();
    const seen: boolean[] = [];
    workspace.subscribe(() => seen.push(workspace.status().syncing));
    await workspace.syncNow();
    expect(seen).toEqual([true, false]);
  });

  it('keeps a PDF the person picked on the phone for an article of a project made here', async () => {
    const workspace = await LocalWorkspace.open(environment());
    const project = await workspace.reader.writer.createProject('Mine');
    const article = await workspace.reader.writer.addArticle(project, { title: 'Local' });

    await workspace.attachPdf(article, new Uint8Array([37, 80]));

    expect(await workspace.reader.pdfSize(article)).toBe(2);
    await expect(workspace.attachPdf(999, new Uint8Array(1))).rejects.toThrow('No article with id 999');
  });
});

describe('LocalWorkspace when the computer changes address (Arca 459)', () => {
  it('finds it at the new address, with the pairing and what waited to be sent', async () => {
    desktop.run("INSERT INTO projects (name) VALUES ('P')");
    const workspace = await pairedWorkspace();
    await workspace.syncNow();
    await workspace.reader.writer.saveDiaryEntry(1, '2026-11-21', 'unsent page');
    network.computerAt = '192.168.0.12:47811';
    await expect(workspace.syncNow()).rejects.toThrow('192.168.0.10:47811');

    await workspace.moveTo('192.168.0.12');

    expect(desktop.store.listPending()).toHaveLength(1);
    expect(workspace.status()).toMatchObject({ address: '192.168.0.12:47811', lastError: null, unreachable: false });
    await flush();
    const reopened = await LocalWorkspace.open(environment());
    expect(reopened.status().address).toBe('192.168.0.12:47811');
  });

  it('keeps the address it had when nothing answers at the new one', async () => {
    const workspace = await pairedWorkspace();

    await expect(workspace.moveTo('192.168.0.99')).rejects.toThrow('O computador não respondeu em 192.168.0.99:47811');

    expect(workspace.status()).toMatchObject({ address: '192.168.0.10:47811', lastError: null, unreachable: false });
    await workspace.syncNow();
    expect((await storage.loadIdentity())?.baseUrl).toBe('http://192.168.0.10:47811');
  });

  it('keeps the address it had when another computer answers at the new one', async () => {
    const workspace = await pairedWorkspace();
    const home = desktop;
    const stranger = new DesktopFixture();
    network.computerAt = '192.168.0.50:47811';
    desktop = stranger;

    await expect(workspace.moveTo('192.168.0.50')).rejects.toThrow('Algo respondeu em 192.168.0.50:47811');

    desktop = home;
    stranger.close();
    expect(workspace.status().address).toBe('192.168.0.10:47811');
  });

  /** Unpairs while the attempt waits for the network, then lets the network answer. */
  async function unpairDuringMove(workspace: LocalWorkspace): Promise<void> {
    let answer = (): void => undefined;
    const waiting = new Promise<void>((resolve) => (answer = resolve));
    network.hold = waiting;
    const move = workspace.moveTo('192.168.0.12').catch(() => undefined);
    await workspace.unpair();
    answer();
    await move;
    network.hold = null;
  }

  it.each([
    ['fails', '192.168.0.10:47811'],
    ['works', '192.168.0.12:47811'],
  ])('stays unpaired when the person unpairs during an attempt that then %s', async (_label, computerAt) => {
    const workspace = await pairedWorkspace();
    network.computerAt = computerAt;

    await unpairDuringMove(workspace);

    expect(workspace.isPaired()).toBe(false);
    expect(await storage.loadIdentity()).toBeNull();
  });

  it('stays unpaired when the attempt works while the phone is still being wiped', async () => {
    let finishWipe = (): void => undefined;
    const wiping = new Promise<void>((resolve) => (finishWipe = resolve));
    const slowWipe = () => storage.wipe().then(() => wiping);
    await pairedWorkspace();
    const workspace = await LocalWorkspace.open({ ...environment(), wipe: slowWipe });
    network.computerAt = '192.168.0.12:47811';

    const move = workspace.moveTo('192.168.0.12').catch(() => undefined);
    const unpaired = workspace.unpair();
    await move;
    finishWipe();
    await unpaired;

    expect(workspace.isPaired()).toBe(false);
    expect(await storage.loadIdentity()).toBeNull();
  });

  it('stays paired when the phone could not be wiped, so the person can try again', async () => {
    await pairedWorkspace();
    const wipe = async () => {
      throw new Error('disk error');
    };
    const workspace = await LocalWorkspace.open({ ...environment(), wipe });

    await expect(workspace.unpair()).rejects.toThrow('disk error');

    expect(workspace.isPaired()).toBe(true);
  });

  it('passes on the reason of a computer that asks to wait', async () => {
    const workspace = await pairedWorkspace();
    const error = { code: 'ERR_REMOTE_THROTTLED', message: 'espere um minuto' };
    network.answer = new Response(JSON.stringify({ ok: false, error }), { status: 429 });

    await expect(workspace.moveTo('192.168.0.12')).rejects.toThrow('espere um minuto');
  });

  it('downloads a PDF from the address it has while another one is tried', async () => {
    const workspace = await syncedWithPdf();

    const move = workspace.moveTo('192.168.0.99').catch(() => undefined);

    expect(await workspace.downloadPdf(1)).toBe(true);
    await move;
  });

  it('keeps a PDF that arrives after the computer moved: the pairing is the same (#268 review)', async () => {
    const workspace = await syncedWithPdf();
    const answer = holdAnswers('/pdf');

    const download = workspace.downloadPdf(1);
    await workspace.moveTo('192.168.0.10:47811');
    answer();

    expect(await download).toBe(true);
    expect((await storage.pdfs.uuids()).size).toBe(1);
  });

  it('refuses what is not an address without trying it', async () => {
    const workspace = await pairedWorkspace();

    await expect(workspace.moveTo('meu computador')).rejects.toThrow('não é um endereço');

    expect(workspace.status()).toMatchObject({ address: '192.168.0.10:47811', lastError: null });
  });
});
