// The plain-HTTP sync listener and the pairing offer, on a real loopback socket.
// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type Database from 'better-sqlite3';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { CommandRegistry } from '../../../../core/commands/CommandRegistry';
import { DatabaseAdapter } from '../../../../core/database/DatabaseAdapter';
import { FakeSecretStore } from '../../../../core/ports/__tests__/fakes/FakeSecretStore';
import { WebCryptoProvider } from '../../../../core/sync/crypto/WebCryptoProvider';
import { LocalLibrary } from '../../../../mobile/src/local/LocalLibrary';
import { HttpSyncTransport } from '../../../../mobile/src/sync/HttpSyncTransport';
import { PhoneSyncClient } from '../../../../mobile/src/sync/PhoneSyncClient';
import {
  baseUrlOf,
  identityOf,
  pairPhone,
  parseScannedOffer,
  type IdentityStorage,
  type PairedDesktop,
} from '../../../../mobile/src/sync/phonePairing';
import { RemoteAccessService, type RemoteAccessHost } from '../RemoteAccessService';
import { FakeCertificateIssuer } from './fakes/FakeCertificateIssuer';
import { FakeSettings } from './fakes/FakeSettings';

const crypto = new WebCryptoProvider(globalThis.crypto);

class MemoryIdentity implements IdentityStorage {
  public saved: PairedDesktop | null = null;
  public async loadIdentity() {
    return this.saved;
  }
  public async saveIdentity(desktop: PairedDesktop) {
    this.saved = desktop;
  }
}

/** The adapter keeps its connection private; this test must look at the sync tables themselves (#212). */
const rawDatabaseOf = (adapter: DatabaseAdapter): Database.Database =>
  (adapter as unknown as { db: Database.Database }).db;

let dir: string;
let db: DatabaseAdapter;
let service: RemoteAccessService;
let secrets: FakeSecretStore;
let settings: FakeSettings;

const newService = (overrides: Partial<RemoteAccessHost> = {}) =>
  new RemoteAccessService({
    offered: true,
    commands: new CommandRegistry(),
    userData: dir,
    secrets,
    settings,
    issueCertificate: new FakeCertificateIssuer().issue,
    encodeQr: async (text) => `<svg>${text}</svg>`,
    addresses: () => ['127.0.0.1'],
    bindHost: '127.0.0.1',
    syncParts: () => db.librarySync.parts(),
    suspendSync: () => db.librarySync.suspend(),
    ...overrides,
  });

beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'emma-syncsvc-'));
  db = new DatabaseAdapter(':memory:');
  secrets = new FakeSecretStore();
  settings = new FakeSettings();
  service = newService();
  await service.setEnabled(true);
});

afterEach(() => {
  service.stop();
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('phone sync over the plain listener', () => {
  it('offers a QR whose code names the plain sync port', async () => {
    const invite = await service.startSyncPairing();
    const offer = parseScannedOffer(invite.url);
    expect(offer.syncPort).toBeGreaterThan(0);
    expect(invite.qrSvg).toContain(invite.url);
    expect(baseUrlOf(offer)).toBe(`http://127.0.0.1:${offer.syncPort}`);
  });

  it('pairs a phone, shows it in the status, and syncs a project over real HTTP', async () => {
    const identityStore = new MemoryIdentity();
    db.createProject('From the computer');
    const offer = parseScannedOffer((await service.startSyncPairing()).url);

    const desktop = await pairPhone(crypto, offer, 'Pixel of Ana', identityStore);
    const library = LocalLibrary.empty(desktop.deviceId, { now: () => 't', newUuid: () => String(Math.random()) });
    await new PhoneSyncClient(crypto, identityOf(desktop), library, new HttpSyncTransport(desktop.baseUrl)).sync();

    expect(service.status().syncDevice).toMatchObject({
      deviceName: 'Pixel of Ana',
      verificationCode: desktop.verificationCode,
    });
    expect(library.rows('projects')).toMatchObject([{ name: 'From the computer' }]);
  });

  it('says whether the phone key is kept encrypted, so the settings screen can warn when it is not (#210)', async () => {
    const pairNow = async () =>
      pairPhone(crypto, parseScannedOffer((await service.startSyncPairing()).url), 'Pixel', new MemoryIdentity());

    await pairNow();
    expect(service.status().syncDevice).toMatchObject({ keyInClear: false });

    secrets.available = false;
    await pairNow();
    expect(service.status().syncDevice).toMatchObject({ keyInClear: true });
  });

  it('sends the PDF of an article, byte for byte, when the phone asks for it', async () => {
    const project = db.createProject('P');
    const article = db.saveArticle(project.id, { title: 'A', source_query: '', source_databases: '', csl_json: '{}' });
    const file = path.join(dir, 'a.pdf');
    fs.writeFileSync(file, Buffer.from('%PDF-1.4 conteúdo'));
    db.updateArticleFilePath(article, file);
    const offer = parseScannedOffer((await service.startSyncPairing()).url);
    const desktop = await pairPhone(crypto, offer, 'Pixel', new MemoryIdentity());
    const library = LocalLibrary.empty(desktop.deviceId, { now: () => 't', newUuid: () => String(Math.random()) });
    const client = new PhoneSyncClient(crypto, identityOf(desktop), library, new HttpSyncTransport(desktop.baseUrl));
    await client.sync();

    const bytes = await client.fetchPdf(library.rows('articles')[0].uuid);

    expect(Buffer.from(bytes ?? []).toString()).toBe('%PDF-1.4 conteúdo');
  });

  it('lists, applies and rejects what the phone changed, through the service the settings screen calls', async () => {
    await service.startSyncPairing(); // changes are only staged by a paired phone
    const project = db.createProject('Review');
    const uuid = db.librarySync.parts().log.uuidOf('projects', project.id);
    const op = (opId: string, name: string) => ({
      opId,
      deviceId: 'd',
      entity: 'projects',
      uuid,
      kind: 'update',
      fields: { name },
      changedAt: 't',
    });
    db.librarySync.parts().store.stage([op('a', 'Renamed'), op('b', 'Other')]);

    expect(service.listPhoneChanges().map((change) => change.opId)).toEqual(['a', 'b']);
    expect(service.applyPhoneChanges(['a'])).toEqual([{ opId: 'a', status: 'applied', reason: null }]);
    expect(service.rejectPhoneChanges(['b'])).toEqual([{ opId: 'b', status: 'rejected', reason: null }]);
    expect(db.getAllProjects()[0].name).toBe('Renamed');
  });

  it('serves nothing but sync on that port: no commands, no pages', async () => {
    const { syncPort } = parseScannedOffer((await service.startSyncPairing()).url);
    const commands = await fetch(`http://127.0.0.1:${syncPort}/api/commands`, {
      headers: { Authorization: 'Bearer anything' },
    });
    const page = await fetch(`http://127.0.0.1:${syncPort}/`);
    expect([commands.status, page.status]).toEqual([401, 404]);
  });

  it('lets the app WebView (https://localhost) preflight the sync calls, and no one else (#208)', async () => {
    const { syncPort } = parseScannedOffer((await service.startSyncPairing()).url);
    const ask = (origin: string) =>
      fetch(`http://127.0.0.1:${syncPort}/api/sync/hello`, { method: 'OPTIONS', headers: { Origin: origin } });
    expect((await ask('https://localhost')).status).toBe(204);
    expect((await ask('https://elsewhere.example')).status).toBe(404);
  });

  it('stops listening when the server is turned off', async () => {
    const { syncPort } = parseScannedOffer((await service.startSyncPairing()).url);
    await service.setEnabled(false);
    await expect(fetch(`http://127.0.0.1:${syncPort}/api/ping`)).rejects.toThrow();
  });

  // #212: with no phone left nobody reads the log, so it must stop growing, and the next phone must get the library
  // as it is now, not everything that ever happened to it.
  it('stops logging when the phone is unpaired, and a new phone gets the library as it is, not its history', async () => {
    const project = db.createProject('Tese');
    const first = parseScannedOffer((await service.startSyncPairing()).url);
    await pairPhone(crypto, first, 'Pixel', new MemoryIdentity());
    for (let edit = 0; edit < 5; edit += 1) db.updateProject(project.id, `Tese ${edit}`);
    db.createProject('Apagado');
    db.deleteProject(db.getAllProjects().find((p) => p.name === 'Apagado')!.id);

    service.revokeSyncDevice();
    // The settings screen polls this every 10 s; it must not switch capture back on while nobody is paired.
    await service.listPhoneChanges();
    db.updateProject(project.id, 'Tese depois');

    const rows = (sql: string) => rawDatabaseOf(db).prepare(sql).all();
    expect(rows('SELECT * FROM sync_changes')).toEqual([]);
    expect(rows("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'sync\\_%' ESCAPE '\\'")).toEqual(
      [],
    );

    const second = parseScannedOffer((await service.startSyncPairing()).url);
    const desktop = await pairPhone(crypto, second, 'Outro celular', new MemoryIdentity());
    const library = LocalLibrary.empty(desktop.deviceId, { now: () => 't', newUuid: () => String(Math.random()) });
    await new PhoneSyncClient(crypto, identityOf(desktop), library, new HttpSyncTransport(desktop.baseUrl)).sync();

    expect(library.rows('projects')).toMatchObject([{ name: 'Tese depois' }]);
    expect(rows("SELECT kind FROM sync_changes WHERE kind != 'insert'")).toEqual([]);
  });

  it('forgets the phone when revoked, and its session stops working', async () => {
    const offer = parseScannedOffer((await service.startSyncPairing()).url);
    const desktop = await pairPhone(crypto, offer, 'Pixel', new MemoryIdentity());
    service.revokeSyncDevice();
    const library = LocalLibrary.empty(desktop.deviceId, { now: () => 't', newUuid: () => 'u' });
    const client = new PhoneSyncClient(crypto, identityOf(desktop), library, new HttpSyncTransport(desktop.baseUrl));
    await expect(client.sync()).rejects.toThrow('is not paired');
  });
});

// The browser access is about to be removed; the phone app must not depend on its HTTPS server.
describe('phone sync without the browser access', () => {
  const noCertificate = async () => {
    throw new Error('no certificate for you');
  };
  /** The computer opened again, now unable to start the HTTPS server: no saved certificate and none to be had. */
  const reopenWithoutHttps = () => {
    service.stop();
    fs.rmSync(path.join(dir, 'lan-certificate.json'));
    service = newService({ issueCertificate: noCertificate });
  };

  it('pairs and syncs a phone although the HTTPS server failed to start', async () => {
    reopenWithoutHttps();
    db.createProject('From the computer');

    const status = await service.setEnabled(true);
    const desktop = await pairPhone(
      crypto,
      parseScannedOffer((await service.startSyncPairing()).url),
      'Pixel',
      new MemoryIdentity(),
    );
    const library = LocalLibrary.empty(desktop.deviceId, { now: () => 't', newUuid: () => String(Math.random()) });
    await new PhoneSyncClient(crypto, identityOf(desktop), library, new HttpSyncTransport(desktop.baseUrl)).sync();

    expect(status).toMatchObject({ running: false, error: 'no certificate for you', syncError: null });
    expect(library.rows('projects')).toMatchObject([{ name: 'From the computer' }]);
  });

  it('comes back at the address the phone knows, and the phone syncs without pairing again', async () => {
    const offer = parseScannedOffer((await service.startSyncPairing()).url);
    const desktop = await pairPhone(crypto, offer, 'Pixel', new MemoryIdentity());
    reopenWithoutHttps();
    db.createProject('Written while the phone was away');

    const status = await service.startIfEnabled();
    const library = LocalLibrary.empty(desktop.deviceId, { now: () => 't', newUuid: () => String(Math.random()) });
    await new PhoneSyncClient(crypto, identityOf(desktop), library, new HttpSyncTransport(desktop.baseUrl)).sync();

    expect(status).toMatchObject({ running: false, syncPort: offer.syncPort });
    expect(library.rows('projects')).toMatchObject([{ name: 'Written while the phone was away' }]);
  });

  it('keeps the port of the paired phone when turned on again with the HTTPS server still down', async () => {
    reopenWithoutHttps();
    const first = await service.setEnabled(true);

    const second = await service.setEnabled(true);

    expect(second.syncPort).toBe(first.syncPort);
    expect(settings.getSetting('remote_access_sync_port')).toBe(String(first.syncPort));
  });

  it('forgets the old failures when turned off', async () => {
    reopenWithoutHttps();
    settings.setSetting('remote_access_sync_port', '70000');
    expect(await service.setEnabled(true)).toMatchObject({ error: 'no certificate for you' });

    expect(await service.setEnabled(false)).toMatchObject({ error: null, syncError: null });
  });

  it('says why the sync port could not open, and leaves the browser access running', async () => {
    service.stop();
    // A port outside the valid range: listen() refuses it with something other than "in use".
    settings.setSetting('remote_access_sync_port', '70000');
    service = newService();

    const status = await service.setEnabled(true);

    expect(status).toMatchObject({ running: true, error: null, syncPort: null });
    expect(status.syncError).toContain('70000');
    await expect(service.startSyncPairing()).rejects.toThrow('ERR_SYNC_NOT_RUNNING');
  });
});

describe('phone sync in a published build', () => {
  it('opens no sync port, even when the library says the access was left on', async () => {
    service.stop();
    service = newService({ offered: false });

    expect(await service.startIfEnabled()).toMatchObject({ enabled: false, syncPort: null });
    await expect(service.startSyncPairing()).rejects.toThrow('ERR_SYNC_NOT_RUNNING');
  });
});
