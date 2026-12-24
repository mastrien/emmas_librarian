import type { CryptoProvider, Bytes } from '../../../core/sync/crypto/CryptoProvider';
import { fromBase64Url, toBase64Url, utf8 } from '../../../core/sync/crypto/bytes';
import { SecureChannel, deriveSessionKey, type SealedMessage } from '../../../core/sync/crypto/SecureChannel';
import type { DecidedChange } from '../../../core/sync/PendingChangeStore';
import type { SyncOperation } from '../../../core/sync/operations';
import type { PdfRequest, PdfResponse, SyncRequest, SyncResponse } from '../../../core/sync/syncProtocol';
import type { LocalLibrary } from '../local/LocalLibrary';
import { watchUndone } from '../local/undoneChanges';

/** The calls the computer answers, with whatever carries them: the messages are sealed, so plain HTTP will do. */
export interface SyncTransport {
  hello(deviceId: string, phoneNonce: string): Promise<{ sessionId: string; desktopNonce: string }>;
  round(sessionId: string, message: SealedMessage): Promise<SealedMessage>;
  pdf(sessionId: string, message: SealedMessage): Promise<SealedMessage>;
}

/** The phone's half of pairing: who it is to the computer, and the long-lived secret they share. */
export interface PhoneIdentity {
  deviceId: string;
  deviceKey: Bytes;
}

/** The phone was unpaired while the computer answered: what it says no longer has where to go (Arca 479). */
export class UnpairedMeanwhileError extends Error {
  constructor() {
    super('Este celular foi despareado enquanto o computador respondia. Nada foi guardado.');
    this.name = 'UnpairedMeanwhileError';
  }
}

/** A safety stop: 200 rounds of 500 changes is 100 thousand rows, more than a library has. */
const MAX_ROUNDS = 200;

export interface SyncReport {
  sent: number;
  staged: number;
  applied: number;
  undone: number;
  received: number;
}

function parseResponse(raw: unknown): SyncResponse {
  const input = raw as Partial<SyncResponse> | null;
  const valid =
    input !== null &&
    typeof input === 'object' &&
    Array.isArray(input.decided) &&
    Array.isArray(input.operations) &&
    typeof input.cursor === 'number' &&
    typeof input.staged === 'number';
  if (!valid)
    throw new Error(`The computer sent a sync answer in an unexpected shape: ${JSON.stringify(raw)?.slice(0, 200)}`);
  return input as SyncResponse;
}

/**
 * One sync round trip from the phone: open a session, send what changed here, and apply what the computer says
 * back (its own changes, and its decisions about what this phone sent).
 *
 * Usage:
 *   const report = await new PhoneSyncClient(crypto, identity, library, transport).sync();
 */
export class PhoneSyncClient {
  constructor(
    private readonly crypto: CryptoProvider,
    private readonly identity: PhoneIdentity,
    private readonly library: LocalLibrary,
    private readonly transport: SyncTransport,
    /** Asked after each answer; false once the phone was unpaired. */
    private readonly stillPaired: () => boolean = () => true,
  ) {}

  /**
   * Syncs until the computer has nothing more: it answers at most 500 changes per round, and a library of two
   * thousand rows (articles first, the diary and the quick-access links last) took five taps on the button (#208).
   * What the phone sent and what the computer decided are reported once; `received` adds up all the rounds.
   */
  public async sync(): Promise<SyncReport> {
    const report = await this.syncRound();
    let cursor = this.library.state.cursor;
    for (let round = 1; round < MAX_ROUNDS; round += 1) {
      const next = await this.syncRound();
      report.received += next.received;
      if (this.library.state.cursor === cursor) break;
      cursor = this.library.state.cursor;
    }
    return report;
  }

  private async syncRound(): Promise<SyncReport> {
    const channel = await this.openChannel();
    const request: SyncRequest = {
      cursor: this.library.state.cursor,
      operations: this.library.pendingOperations(),
      processed: this.library.takeProcessed(),
    };
    this.library.markSent();
    const response = await this.exchange(channel, request);
    return this.absorb(request, response);
  }

  /** The PDF of an article from the computer, or null when the article has none there. */
  public async fetchPdf(articleUuid: string): Promise<Uint8Array | null> {
    const opened = await this.openChannel();
    const request: PdfRequest = { articleUuid };
    const sealed = await opened.channel.seal(utf8(JSON.stringify(request)));
    const reply = await this.transport.pdf(opened.sessionId, sealed);
    const response = JSON.parse(new TextDecoder().decode(await opened.channel.unseal(reply))) as PdfResponse;
    this.requirePaired();
    return response.found && response.data ? fromBase64Url(response.data) : null;
  }

  private requirePaired(): void {
    if (!this.stillPaired()) throw new UnpairedMeanwhileError();
  }

  private async openChannel(): Promise<{ channel: SecureChannel; sessionId: string }> {
    const phoneNonce = this.crypto.randomBytes(16);
    const hello = await this.transport.hello(this.identity.deviceId, toBase64Url(phoneNonce));
    this.requirePaired();
    const desktopNonce = fromBase64Url(hello.desktopNonce) as Bytes;
    const key = await deriveSessionKey(this.crypto, this.identity.deviceKey, phoneNonce, desktopNonce);
    return {
      channel: new SecureChannel(this.crypto, key, 'phone', this.identity.deviceId),
      sessionId: hello.sessionId,
    };
  }

  private async exchange(
    opened: { channel: SecureChannel; sessionId: string },
    request: SyncRequest,
  ): Promise<SyncResponse> {
    const sealed = await opened.channel.seal(utf8(JSON.stringify(request)));
    const reply = await this.transport.round(opened.sessionId, sealed);
    const plain = await opened.channel.unseal(reply);
    this.requirePaired();
    return parseResponse(JSON.parse(new TextDecoder().decode(plain)));
  }

  private absorb(request: SyncRequest, response: SyncResponse): SyncReport {
    this.library.forgetProcessed(request.processed);
    const undone = this.settle(response.decided);
    this.library.applyRemote(response.operations as SyncOperation[]);
    this.library.setCursor(response.cursor);
    const applied = response.decided.filter((change) => change.status === 'applied').length;
    return {
      sent: request.operations.length,
      staged: response.staged,
      applied,
      undone,
      received: response.operations.length,
    };
  }

  /** Applied changes are confirmed; refused or skipped ones are undone. Returns how many were undone. */
  private settle(decided: DecidedChange[]): number {
    const waiting = [...this.library.state.outbox];
    const known = new Set(waiting.map(({ operation }) => operation.opId));
    const mine = decided.filter((change) => known.has(change.opId));
    const refused = mine.filter((change) => change.status !== 'applied');
    this.library.undo(
      refused.map((change) => change.opId),
      watchUndone(this.library, refused, waiting),
    );
    // After the undoing, which must see the accepted changes made on top of the refused ones (Arca 454).
    this.library.confirm(mine.filter((change) => change.status === 'applied').map((change) => change.opId));
    return refused.length;
  }
}
