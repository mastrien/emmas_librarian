import type { AddressInfo, Server } from 'net';

/** What a listener needs to keep its port between runs. */
export interface SavedPort {
  settings: { getSetting(key: string): string | null; setSetting(key: string, value: string): void };
  key: string;
  /** Used the first time, before any port was saved. */
  fallback: number;
  host: string;
}

function listen(server: Server, port: number, host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve((server.address() as AddressInfo).port);
    });
  });
}

/** An 'error' event with no listener ends the main process; one that comes after the start must only reach the log. */
function logLateErrors(server: Server, key: string): void {
  server.on('error', (failure) =>
    console.error(JSON.stringify({ level: 'error', event: 'lan_server_error', port: key, message: failure.message })),
  );
}

/**
 * Listens on the port of the last run, so a paired phone finds this computer at the same address; if another program
 * took it, on any free port. Answers the port in use, already saved; when it cannot be saved, the server is closed.
 *
 * Usage:
 *   const port = await listenOnSavedPort(server, { settings, key: 'remote_access_sync_port', fallback: 47811, host });
 */
export async function listenOnSavedPort(server: Server, { settings, key, fallback, host }: SavedPort): Promise<number> {
  const wanted = Number(settings.getSetting(key)) || fallback;
  const bound = await listen(server, wanted, host).catch((failure: NodeJS.ErrnoException) => {
    if (failure.code !== 'EADDRINUSE') throw failure;
    return listen(server, 0, host);
  });
  logLateErrors(server, key);
  try {
    settings.setSetting(key, String(bound));
  } catch (failure) {
    // The caller keeps no server of a failed start: left open, nobody could close it (#260 review).
    server.close();
    throw failure;
  }
  return bound;
}
