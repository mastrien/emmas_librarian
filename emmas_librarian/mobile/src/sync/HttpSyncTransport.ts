import type { PairingAnswer } from '../../../core/sync/crypto/pairing';
import type { SealedMessage } from '../../../core/sync/crypto/SecureChannel';
import type { SyncTransport } from './PhoneSyncClient';
import { addressOf } from './computerAddress';

interface Reply<T> {
  ok: boolean;
  result?: T;
  error?: { code: string; message: string };
}

/** The computer answered, but refused: `code` is its error code (ERR_SYNC_REFUSED, ERR_REMOTE_THROTTLED, ...). */
export class SyncRefusedError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'SyncRefusedError';
  }

  /** False for a computer that is only busy (429) or failed (5xx): its own reason is what helps then. */
  public refusesThisPhone(): boolean {
    return this.status !== 429 && this.status < 500;
  }
}

/** Nothing answered at the address: the computer is off, the app is closed, or the network gave it another number. */
export class ComputerUnreachableError extends Error {
  constructor(baseUrl: string, cause: unknown) {
    super(
      `O computador não respondeu em ${addressOf(baseUrl)}. Confira se o Emma's Librarian está aberto nele, com a sincronização ligada, e se os dois aparelhos estão na mesma rede.`,
      { cause },
    );
    this.name = 'ComputerUnreachableError';
  }
}

/** Something answered at an address the person typed, and refused this phone: most likely another computer. */
export class NotThePairedComputerError extends Error {
  constructor(baseUrl: string, cause: unknown) {
    super(
      `Algo respondeu em ${addressOf(baseUrl)}, mas não aceitou este celular. Confira se é o endereço do computador pareado e se ele ainda mostra este celular como pareado.`,
      { cause },
    );
    this.name = 'NotThePairedComputerError';
  }
}

/**
 * Carries the sync calls to the computer over HTTP. Everything of value in them is already sealed by the
 * secure channel (or, for pairing, is a proof that reveals nothing), so the transport adds no secrecy of its own.
 *
 * Usage:
 *   const transport = new HttpSyncTransport('http://192.168.0.10:47811');
 *   const client = new PhoneSyncClient(crypto, identity, library, transport);
 */
export class HttpSyncTransport implements SyncTransport {
  constructor(
    private readonly baseUrl: string,
    private readonly send: typeof fetch = (...args) => fetch(...args),
  ) {}

  public pair(answer: PairingAnswer): Promise<{ deviceId: string; deviceName: string }> {
    return this.post('pair', { answer });
  }

  public hello(deviceId: string, phoneNonce: string): Promise<{ sessionId: string; desktopNonce: string }> {
    return this.post('hello', { deviceId, phoneNonce });
  }

  public round(sessionId: string, message: SealedMessage): Promise<SealedMessage> {
    return this.post('round', { sessionId, message });
  }

  public pdf(sessionId: string, message: SealedMessage): Promise<SealedMessage> {
    return this.post('pdf', { sessionId, message });
  }

  private async post<T>(step: string, body: object): Promise<T> {
    const response = await this.send(`${this.baseUrl}/api/sync/${step}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch((failure: unknown) => {
      throw new ComputerUnreachableError(this.baseUrl, failure);
    });
    const reply = (await response.json().catch(() => ({}))) as Reply<T>;
    if (response.ok && reply.ok && reply.result !== undefined) return reply.result;
    const { code = 'ERR_INTERNAL', message = `The computer answered ${response.status}.` } = reply.error ?? {};
    throw new SyncRefusedError(code, message, response.status);
  }
}
