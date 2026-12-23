import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, it, expect } from 'vitest';
import { browserLocalEnvironment } from '../browserWorkspace';

describe('browserLocalEnvironment', () => {
  const parts = () => ({
    indexedDB: new IDBFactory(),
    crypto: globalThis.crypto,
    fetch: (async () => new Response('{}')) as typeof fetch,
    userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120',
    newUuid: () => globalThis.crypto.randomUUID(),
  });

  it('opens an empty workspace on the browser’s own storage', async () => {
    const workspace = await browserLocalEnvironment(parts()).open();
    expect(workspace.isPaired()).toBe(false);
    expect(await workspace.reader.listProjects()).toEqual([]);
  });

  it('keeps what is written, in the same storage, when opened again', async () => {
    const shared = parts();
    const first = await browserLocalEnvironment(shared).open();
    await first.reader.writer.createProject('Ideas');
    await new Promise((resolve) => setTimeout(resolve, 20));

    const again = await browserLocalEnvironment(shared).open();

    expect(await again.reader.listProjects()).toMatchObject([{ name: 'Ideas' }]);
  });

  it('passes on the scanner it was given', () => {
    const scan = async () => 'code';
    expect(browserLocalEnvironment({ ...parts(), scan }).scan).toBe(scan);
  });
});
