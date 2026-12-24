import type { SecretStore } from '../../../core/ports/SecretStore';
import type { SyncRoutes } from '../../../core/remote/RemoteGateway';
import { DesktopSyncHub } from '../../../core/sync/DesktopSyncHub';
import type { LibrarySyncParts } from '../../../core/sync/LibrarySync';
import type { DecidedChange } from '../../../core/sync/PendingChangeStore';
import { SyncDeviceRegistry } from '../../../core/sync/SyncDeviceRegistry';
import { WebCryptoProvider } from '../../../core/sync/crypto/WebCryptoProvider';
import { toBase64Url, utf8 } from '../../../core/sync/crypto/bytes';
import type { PendingPhoneChange, PhoneChangeDecision, RemoteSyncDevice } from '../../../src/types/remoteAccess';
import { FileSyncDeviceStore } from './FileSyncDeviceStore';

export interface PhoneSyncHost {
  userData: string;
  secrets: SecretStore;
  /** The sync side of the open library; without it the computer does not sync. */
  syncParts?: () => LibrarySyncParts;
  /** Stops change capture and empties the log once the phone is unpaired (#212); without it they keep growing. */
  suspendSync?: () => void;
  now?: () => number;
}

/**
 * What the desktop app does for the phone sync: the paired phone, the pairing offer, the encrypted routes the
 * sync port exposes, and the review of what the phone changed (the dry run). The protocol itself is in core/sync.
 *
 * Usage:
 *   const sync = new PhoneSyncAccess({ userData, secrets, syncParts: () => db.librarySync.parts() });
 *   const { url } = await sync.offerUrl('192.168.0.10', 47811);
 */
export class PhoneSyncAccess {
  private readonly registry: SyncDeviceRegistry;
  private hub: DesktopSyncHub | null = null;
  private verificationCode: string | null = null;
  /** True from an unpair until the next offer: change capture is off, and nothing may switch it back on (#212). */
  private suspended = false;

  constructor(private readonly host: PhoneSyncHost) {
    this.registry = new SyncDeviceRegistry(new FileSyncDeviceStore(host.userData, host.secrets));
  }

  public available(): boolean {
    return this.host.syncParts !== undefined;
  }

  /**
   * The encrypted calls for the sync port, or undefined when this computer does not sync. They are lazy on
   * purpose: answering the routes must not install the sync schema (triggers, a uuid for every row) in a library
   * whose owner never paired a phone. The schema goes in when the first offer is opened, or at once when a phone
   * was paired in an earlier run (#207 review, M1).
   */
  public routes(): SyncRoutes | undefined {
    if (!this.available()) return undefined;
    return {
      completePairing: async (answer) => this.hubForRoute('pair').completePairing(answer),
      hello: async (deviceId, phoneNonce, origin) => this.hubForRoute('hello').hello(deviceId, phoneNonce, origin),
      round: async (sessionId, message) => this.hubForRoute('round').round(sessionId, message),
      pdf: async (sessionId, message) => this.hubForRoute('pdf').pdf(sessionId, message),
    };
  }

  /**
   * A new one-time pairing offer as the address a QR code carries; the offer travels in the fragment. The port goes
   * under both names because the phone apps already installed require `port` and connect to `syncPort`.
   */
  public async offerUrl(address: string, port: number): Promise<{ url: string; expiresAt: string }> {
    this.suspended = false;
    this.parts(); // after an unpair, capture is off until a phone is offered again; cheap when installed
    const offer = await this.ensureHub().createOffer();
    const encoded = toBase64Url(utf8(JSON.stringify({ ...offer, address, port, syncPort: port })));
    return { url: `http://${address}:${port}/#sync=${encoded}`, expiresAt: new Date(offer.expiresAt).toISOString() };
  }

  public device(): RemoteSyncDevice | null {
    const [stored] = this.registry.list();
    if (!stored) return null;
    const { keyProtected, ...device } = stored;
    return { ...device, keyInClear: keyProtected === false, verificationCode: this.verificationCode };
  }

  /** Forgets the phone and ends its open sessions: a session opened before the revoke must not keep answering (M2). */
  public revoke(): void {
    const revoked = this.registry.list();
    for (const { deviceId } of revoked) {
      this.registry.revoke(deviceId);
      this.hub?.closeSessionsOf(deviceId);
    }
    this.verificationCode = null;
    if (revoked.length === 0) return;
    // No phone is left to read the log: stop growing it. The hub stays (it answers "not paired", as before); the
    // next offer reinstalls capture through `parts()`.
    this.host.suspendSync?.();
    this.suspended = true;
  }

  /**
   * What the phone sent and still waits for the user's decision. Empty, without touching the library, while no
   * phone is paired and no offer is open: the settings screen polls this every 10 s (#207 review, B).
   */
  public listPending(): PendingPhoneChange[] {
    const parts = this.partsForReview();
    if (!parts) return [];
    return parts.store.listPending().map(({ operation, current, addition, answer }) => ({
      opId: operation.opId,
      entity: operation.entity,
      kind: operation.kind,
      fields: operation.fields,
      current,
      addition,
      answer,
      changedAt: operation.changedAt,
    }));
  }

  public apply(opIds: string[]): PhoneChangeDecision[] {
    return (this.partsForReview()?.store.apply(opIds) ?? []).map(toDecision);
  }

  public reject(opIds: string[]): PhoneChangeDecision[] {
    return (this.partsForReview()?.store.reject(opIds) ?? []).map(toDecision);
  }

  /** The sync side for the review, or null while nothing could have been staged (see `hasPhoneOrOffer`). */
  private partsForReview(): LibrarySyncParts | null {
    if (!this.available()) return this.parts(); // throws, naming why
    // The settings screen asks every 10 s: `parts()` after an unpair would install the triggers again (#212 review).
    if (this.suspended) return null;
    return this.hasPhoneOrOffer() ? this.parts() : null;
  }

  private parts(): LibrarySyncParts {
    if (!this.host.syncParts)
      throw new Error('Phone sync is not available on this computer: no library with sync support is open.');
    return this.host.syncParts();
  }

  /** The one condition under which the sync schema may exist: a phone is paired or an offer was opened. */
  private hasPhoneOrOffer(): boolean {
    return this.hub !== null || this.registry.list().length > 0;
  }

  private hubForRoute(step: string): DesktopSyncHub {
    if (this.hasPhoneOrOffer()) return this.ensureHub();
    throw new Error(
      `No phone is paired with this computer and no pairing is open (step "${step}"); open "Parear um celular" and read the QR code.`,
    );
  }

  private ensureHub(): DesktopSyncHub {
    if (this.hub) return this.hub;
    const { log, builder, store, readPdf } = this.parts();
    this.hub = new DesktopSyncHub({
      crypto: new WebCryptoProvider(globalThis.crypto),
      registry: this.registry,
      log,
      builder,
      store,
      readPdf,
      now: this.host.now ?? Date.now,
      onPaired: (device) => {
        this.verificationCode = device.verificationCode;
      },
    });
    return this.hub;
  }
}

const toDecision = (change: DecidedChange): PhoneChangeDecision => ({
  opId: change.opId,
  status: change.status,
  reason: change.reason,
});
