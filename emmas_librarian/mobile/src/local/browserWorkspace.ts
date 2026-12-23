import { WebCryptoProvider } from '../../../core/sync/crypto/WebCryptoProvider';
import type { LocalAppEnvironment } from '../App';
import { deviceNameFrom } from './deviceName';
import { IndexedDbStorage, openMobileDatabase } from './IndexedDbStorage';
import { LocalWorkspace } from './LocalWorkspace';

/** What the page offers that the workspace builds on; tests pass fakes. */
export interface BrowserParts {
  indexedDB: IDBFactory;
  crypto: Crypto;
  /** In the app this goes through CapacitorHttp, which may call the computer's plain HTTP port (#208). */
  fetch: typeof fetch;
  userAgent: string;
  newUuid: () => string;
  scan?: () => Promise<string>;
}

/**
 * Wires the phone's workspace to the browser (or the Capacitor WebView): IndexedDB for its library and PDFs, Web
 * Crypto for the cipher, `fetch` for the computer.
 *
 * @example const local = browserLocalEnvironment({ indexedDB, crypto, fetch, userAgent: navigator.userAgent, … });
 */
export function browserLocalEnvironment(parts: BrowserParts): LocalAppEnvironment {
  return {
    scan: parts.scan,
    open: async () => {
      const storage = new IndexedDbStorage(await openMobileDatabase(parts.indexedDB));
      return LocalWorkspace.open({
        state: storage,
        pdfs: storage,
        identity: storage,
        wipe: () => storage.clear(),
        crypto: new WebCryptoProvider(parts.crypto),
        send: (...args) => parts.fetch(...args),
        clock: { now: () => new Date().toISOString(), newUuid: parts.newUuid },
        deviceName: deviceNameFrom(parts.userAgent),
      });
    },
  };
}
