import type {
  PendingPhoneChange,
  PhoneChangeDecision,
  RemoteAccessStatus,
  SyncPairingInvite,
} from '../../../src/types/remoteAccess';
import type { SecretStore } from '../../../core/ports/SecretStore';
import type { LibrarySyncParts } from '../../../core/sync/LibrarySync';
import type { QrEncoder } from './qrEncoder';
import { PhoneSyncAccess } from './PhoneSyncAccess';
import { PhoneSyncListener } from './PhoneSyncListener';

/** Where the choice and the port are remembered: the library's settings. */
export interface RemoteAccessSettings {
  getSetting(key: string): string | null;
  setSetting(key: string, value: string): void;
}

export interface RemoteAccessHost {
  /** False in a published build while the phone app is in development: nothing listens, whatever was saved. */
  offered: boolean;
  userData: string;
  secrets: SecretStore;
  settings: RemoteAccessSettings;
  encodeQr: QrEncoder;
  /** IPv4 addresses of this computer on the local network, asked each time (they change with the network). */
  addresses: () => string[];
  /** Interface the server listens on; every interface by default, loopback in tests. */
  bindHost?: string;
  /** The sync side of the open library; without it, no phone sync. */
  syncParts?: () => LibrarySyncParts;
  /** Stops change capture and empties the log when the phone is unpaired (#212). */
  suspendSync?: () => void;
}

const ENABLED_KEY = 'remote_access_enabled';

/**
 * What the desktop app opens on the local network (#32), off until the person turns it on: the port the phone app
 * syncs through (PhoneSyncListener). This class owns its lifecycle and the pairing; the protocol is in core/sync.
 *
 * Usage:
 *   const remote = new RemoteAccessService({ userData, secrets, settings: db, ... });
 *   await remote.startIfEnabled();
 *   const invite = await remote.startSyncPairing(); // show invite.qrSvg
 */
export class RemoteAccessService {
  private error: string | null = null;
  /** The last start or stop asked for; the next one waits for it (see `inTurn`). */
  private lastTurn: Promise<unknown> = Promise.resolve();
  private readonly phoneSync: PhoneSyncAccess;
  private readonly listener: PhoneSyncListener;

  constructor(private readonly host: RemoteAccessHost) {
    this.phoneSync = new PhoneSyncAccess(host);
    this.listener = new PhoneSyncListener(host.settings, host.bindHost ?? '0.0.0.0');
  }

  private isEnabled(): boolean {
    return this.host.offered && this.host.settings.getSetting(ENABLED_KEY) === 'true';
  }

  status(): RemoteAccessStatus {
    return {
      enabled: this.isEnabled(),
      port: this.listener.port,
      addresses: this.host.addresses(),
      syncDevice: this.phoneSync.device(),
      error: this.error,
    };
  }

  /** Starts listening when the person left it on; a failure is reported in the status, never thrown. */
  startIfEnabled(): Promise<RemoteAccessStatus> {
    return this.inTurn(() => this.listenIfEnabled());
  }

  setEnabled(enabled: boolean): Promise<RemoteAccessStatus> {
    return this.inTurn(() => {
      this.host.settings.setSetting(ENABLED_KEY, enabled ? 'true' : 'false');
      if (!enabled) this.stop();
      return this.listenIfEnabled();
    });
  }

  /**
   * One start or stop at a time. Two quick clicks would otherwise open two ports, of which only one could be closed,
   * and save the wrong one for the paired phone (#260 and #261 reviews).
   */
  private inTurn(change: () => Promise<RemoteAccessStatus>): Promise<RemoteAccessStatus> {
    const turn = this.lastTurn.then(change);
    this.lastTurn = turn.catch(() => undefined);
    return turn;
  }

  private async listenIfEnabled(): Promise<RemoteAccessStatus> {
    const routes = this.isEnabled() ? this.phoneSync.routes() : undefined;
    if (!routes) return this.status();
    try {
      await this.listener.start(routes);
      this.error = null;
    } catch (failure) {
      this.error = failure instanceof Error ? failure.message : String(failure);
      console.error('Phone sync failed to start:', failure);
    }
    return this.status();
  }

  /** Opens a one-time offer for encrypted sync and answers what the desktop shows for the phone to read. */
  async startSyncPairing(): Promise<SyncPairingInvite> {
    const { port } = this.listener;
    const address = this.host.addresses()[0];
    if (!port || !address) {
      throw new Error(
        `[ERR_SYNC_NOT_RUNNING] A sincronização com o celular não está ativa ou este computador não está em uma rede. Offending value: port=${port ?? 'nenhuma'}, address=${address ?? 'nenhum'}. Expected shape: porta de sincronização aberta e um endereço IPv4 na rede local.`,
      );
    }
    const { url, expiresAt } = await this.phoneSync.offerUrl(address, port);
    return { url, expiresAt, qrSvg: await this.host.encodeQr(url) };
  }

  revokeSyncDevice(): RemoteAccessStatus {
    this.phoneSync.revoke();
    return this.status();
  }

  listPhoneChanges(): PendingPhoneChange[] {
    return this.phoneSync.listPending();
  }

  applyPhoneChanges(opIds: string[]): PhoneChangeDecision[] {
    return this.phoneSync.apply(opIds);
  }

  rejectPhoneChanges(opIds: string[]): PhoneChangeDecision[] {
    return this.phoneSync.reject(opIds);
  }

  stop(): void {
    this.listener.stop();
    this.error = null;
  }
}
