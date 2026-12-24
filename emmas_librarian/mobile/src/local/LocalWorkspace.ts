import type { CryptoProvider } from '../../../core/sync/crypto/CryptoProvider';
import { PhoneSyncClient, type SyncReport } from '../sync/PhoneSyncClient';
import {
  ComputerUnreachableError,
  HttpSyncTransport,
  NotThePairedComputerError,
  SyncRefusedError,
} from '../sync/HttpSyncTransport';
import { addressOf, baseUrlFrom } from '../sync/computerAddress';
import {
  identityOf,
  pairPhone,
  parseScannedOffer,
  type IdentityStorage,
  type PairedDesktop,
} from '../sync/phonePairing';
import { LocalLibrary, type LibraryClock } from './LocalLibrary';
import { describePending, type PendingChange } from './describePending';
import { LocalProjectReader } from './LocalProjectReader';
import { emptyState, withEveryEntity, type LibraryState, type UndoneChange } from './libraryState';
import type { PdfStorage, StateStorage } from './storage';
import { errorText } from '../errorText';

/** What the workspace needs from the phone; tests pass fakes for each. */
export interface WorkspaceEnvironment {
  state: StateStorage;
  pdfs: PdfStorage;
  identity: IdentityStorage;
  /** Forgets all of it on this phone (unpairing). */
  wipe: () => Promise<void>;
  crypto: CryptoProvider;
  send: typeof fetch;
  clock: LibraryClock;
  deviceName: string;
}

export interface WorkspaceStatus {
  pairedTo: string | null;
  verificationCode: string | null;
  /** Where this phone looks for the computer, as the computer shows it: `192.168.0.10:47811`. */
  address: string | null;
  pendingChanges: number;
  lastSyncAt: string | null;
  lastError: string | null;
  /** The last sync got no answer from that address. */
  unreachable: boolean;
  syncing: boolean;
}

/**
 * Everything the phone app holds: its copy of the library, the PDFs it kept, who it is paired with, and the
 * operations on them (pair, sync, download a PDF, unpair). The screens talk to this, never to storage or HTTP.
 *
 * Usage:
 *   const workspace = await LocalWorkspace.open(environment);
 *   await workspace.pair(scannedText);
 *   await workspace.syncNow();
 */
export class LocalWorkspace {
  public readonly reader: LocalProjectReader;
  private lastFailure: unknown = null;
  private syncing = false;
  private readonly listeners = new Set<() => void>();
  private changes = 0;

  private constructor(
    public readonly library: LocalLibrary,
    private readonly env: WorkspaceEnvironment,
    private desktop: PairedDesktop | null,
  ) {
    this.reader = new LocalProjectReader(library, env.pdfs);
  }

  /** Opens what this phone saved last time, or starts empty. */
  public static async open(env: WorkspaceEnvironment): Promise<LocalWorkspace> {
    const desktop = await env.identity.loadIdentity();
    const saved = await env.state.load();
    const state: LibraryState = saved ? withEveryEntity(saved) : emptyState(desktop?.deviceId ?? env.clock.newUuid());
    // The saved copy is written after every change; a failed write is reported on the next sync, not here.
    let opened: LocalWorkspace | null = null;
    const library = new LocalLibrary(state, env.clock, () => {
      void env.state.save(state).catch(() => undefined);
      opened?.libraryWritten();
    });
    opened = new LocalWorkspace(library, env, desktop);
    return opened;
  }

  public status(): WorkspaceStatus {
    return {
      pairedTo: this.desktop?.deviceName ?? null,
      verificationCode: this.desktop?.verificationCode ?? null,
      address: this.desktop && addressOf(this.desktop.baseUrl),
      pendingChanges: this.library.state.outbox.length,
      lastSyncAt: this.library.state.lastSyncAt ?? null,
      lastError: this.lastFailure === null ? null : errorText(this.lastFailure),
      unreachable: this.lastFailure instanceof ComputerUnreachableError,
      syncing: this.syncing,
    };
  }

  public isPaired(): boolean {
    return this.desktop !== null;
  }

  /** Tells the screens something changed (a sync started or ended, a pairing was made). */
  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** @throws Error with the reason in words for the screen, when the code is wrong, expired or already used */
  public async pair(scannedText: string): Promise<PairedDesktop> {
    const offer = parseScannedOffer(scannedText);
    this.desktop = await pairPhone(this.env.crypto, offer, this.env.deviceName, this.env.identity, this.env.send);
    this.library.state.deviceId = this.desktop.deviceId;
    this.lastFailure = null;
    this.changed();
    return this.desktop;
  }

  /** One round trip with the computer. A failure is kept in the status and thrown, so a screen can show it. */
  public async syncNow(): Promise<SyncReport> {
    const desktop = this.desktopOrThrow();
    try {
      return await this.exchangeWith(desktop);
    } catch (error) {
      if (this.desktop === desktop) this.lastFailure = error;
      this.changed();
      throw error;
    }
  }

  /**
   * Looks for the same computer at another address, by syncing there. The address is kept only when that works: only
   * the paired computer can answer, so a wrong number never replaces one that may still be right (Arca 459). Until
   * then nothing here changes, and an unpairing meanwhile ends the attempt (`UnpairedMeanwhileError`).
   *
   * @throws Error with the reason in words for the screen; the phone then keeps the address it had
   */
  public async moveTo(typed: string): Promise<SyncReport> {
    const before = this.desktopOrThrow();
    const moved = { ...before, baseUrl: baseUrlFrom(typed, before.baseUrl) };
    const report = await this.exchangeWith(moved).catch((error: unknown) => {
      throw error instanceof SyncRefusedError && error.refusesThisPhone()
        ? new NotThePairedComputerError(moved.baseUrl, error)
        : error;
    });
    this.desktop = moved;
    this.changed();
    await this.env.identity.saveIdentity(moved);
    return report;
  }

  private async exchangeWith(desktop: PairedDesktop): Promise<SyncReport> {
    this.syncing = true;
    this.changed();
    try {
      const report = await this.clientFor(desktop).sync();
      this.library.recordSync(this.env.clock.now());
      this.lastFailure = null;
      return report;
    } finally {
      this.syncing = false;
      this.changed();
    }
  }

  /** Keeps the PDF of an article on this phone. Returns false when the computer has none for it. */
  public async downloadPdf(articleId: number): Promise<boolean> {
    const article = this.library.rows('articles').find((row) => row.id === articleId);
    if (!article) throw new Error(`No article with id ${articleId} on this phone`);
    const bytes = await this.clientFor(this.desktopOrThrow()).fetchPdf(article.uuid);
    if (!bytes) return false;
    await this.env.pdfs.put(article.uuid, bytes);
    this.changed();
    return true;
  }

  /** Keeps a PDF the person picked on the phone (for an article of a project made here). */
  public async attachPdf(articleId: number, bytes: Uint8Array): Promise<void> {
    const article = this.library.rows('articles').find((row) => row.id === articleId);
    if (!article) throw new Error(`No article with id ${articleId} on this phone`);
    await this.env.pdfs.put(article.uuid, bytes);
    this.changed();
  }

  /** What waits for the computer's confirmation, in words. */
  public pendingList(): PendingChange[] {
    return describePending(this.library);
  }

  /** What the computer did not take and this phone undid, until the person puts it away. */
  public undoneList(): UndoneChange[] {
    return this.library.state.undone ?? [];
  }

  /** Forgets the ones on screen, and redraws at once, also while a sync runs. */
  public dismissUndone(ids: string[]): void {
    this.library.dismissUndone(ids);
    this.changed();
  }

  /** What unpairing would throw away, to show before asking. */
  public lossesOnUnpair(): { pendingChanges: number; ownProjects: number } {
    const own = Object.values(this.library.state.origins).filter((origin) => origin === 'own').length;
    return { pendingChanges: this.library.state.outbox.length, ownProjects: own };
  }

  /** Forgets the pairing and the copy of the library (plan 2026-11-21); projects made here are lost too. */
  public async unpair(): Promise<void> {
    const forgotten = this.desktop;
    // Before the wipe, not after: an answer arriving while it runs would be saved again (#265 review, Arca 479).
    this.desktop = null;
    await this.env.wipe().catch((failure: unknown) => {
      this.desktop = forgotten; // still on this phone, so the person can try again
      throw failure;
    });
    this.lastFailure = null;
    const fresh = emptyState(this.env.clock.newUuid());
    Object.assign(this.library.state, fresh);
    this.changed();
  }

  private desktopOrThrow(): PairedDesktop {
    if (this.desktop) return this.desktop;
    throw new Error('This phone is not paired with a computer; read the QR code of "Parear um celular".');
  }

  private clientFor(desktop: PairedDesktop): PhoneSyncClient {
    const transport = new HttpSyncTransport(desktop.baseUrl, this.env.send);
    // The key names the pairing: each pairing makes a new one, and a new address keeps it (#268 review).
    const stillPaired = () => this.desktop?.deviceKey === desktop.deviceKey;
    return new PhoneSyncClient(this.env.crypto, identityOf(desktop), this.library, transport, stillPaired);
  }

  /** Counts what the screens were told about; changes whenever `subscribe` listeners are called. */
  public changeCount(): number {
    return this.changes;
  }

  /** A write made on the phone. A sync writes many rows and announces itself when it starts and ends. */
  private libraryWritten(): void {
    if (!this.syncing) this.changed();
  }

  private changed(): void {
    this.changes += 1;
    for (const listener of this.listeners) listener();
  }
}
