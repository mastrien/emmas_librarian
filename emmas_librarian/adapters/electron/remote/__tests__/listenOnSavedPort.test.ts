// Real loopback sockets: whether a port is taken is up to the system.
// @vitest-environment node
import http from 'http';
import type { AddressInfo } from 'net';
import { afterEach, describe, expect, it } from 'vitest';
import { listenOnSavedPort } from '../listenOnSavedPort';
import { FakeSettings } from './fakes/FakeSettings';

const servers: http.Server[] = [];
const newServer = () => {
  const server = http.createServer();
  servers.push(server);
  return server;
};
const portOf = (server: http.Server) => (server.address() as AddressInfo).port;

/** A port that was free a moment ago; the system hands out others first, so it stays free for the test. */
async function freePort(): Promise<number> {
  const probe = http.createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = portOf(probe);
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

describe('listenOnSavedPort', () => {
  it('uses the fallback the first time and saves it', async () => {
    const settings = new FakeSettings();
    const fallback = await freePort();

    const port = await listenOnSavedPort(newServer(), { settings, key: 'k', fallback, host: '127.0.0.1' });

    expect(port).toBe(fallback);
    expect(settings.getSetting('k')).toBe(String(fallback));
  });

  it('goes back to the saved port', async () => {
    const saved = await freePort();
    const settings = new FakeSettings({ k: String(saved) });

    const port = await listenOnSavedPort(newServer(), { settings, key: 'k', fallback: 1, host: '127.0.0.1' });

    expect(port).toBe(saved);
  });

  it('takes another port, and remembers it, when the saved one is in use', async () => {
    const other = newServer();
    await new Promise<void>((resolve) => other.listen(0, '127.0.0.1', resolve));
    const settings = new FakeSettings({ k: String(portOf(other)) });
    const server = newServer();

    const port = await listenOnSavedPort(server, { settings, key: 'k', fallback: 1, host: '127.0.0.1' });

    expect(port).not.toBe(portOf(other));
    expect(port).toBe(portOf(server));
    expect(settings.getSetting('k')).toBe(String(port));
  });

  it('fails, saving nothing, for any other reason', async () => {
    const settings = new FakeSettings({ k: '70000' });

    await expect(
      listenOnSavedPort(newServer(), { settings, key: 'k', fallback: 1, host: '127.0.0.1' }),
    ).rejects.toThrow('70000');
    expect(settings.getSetting('k')).toBe('70000');
  });
});
