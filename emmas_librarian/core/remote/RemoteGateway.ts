import type { CommandRegistry } from '../commands/CommandRegistry';
import { AppError } from '../errors/AppError';
import { shellFailureFrom } from '../errors/shellFailureFrom';
import type { PairingAnswer } from '../sync/crypto/pairing';
import type { SealedMessage } from '../sync/crypto/SecureChannel';
import { AttemptWindow } from './AttemptWindow';
import type { PairedDevices } from './PairedDevices';
import type { PairingDesk } from './PairingDesk';
import { authorizeRemoteCommand, listRemoteCommands, type RemotePrincipal } from './remoteAccessPolicy';

/** An HTTP request as the gateway needs it, whatever server received it. */
export interface GatewayRequest {
  method: string;
  /** Path without the query string. */
  path: string;
  /** Header names in lower case. */
  headers: Record<string, string | undefined>;
  body: Buffer;
  remoteAddress: string;
}

export interface GatewayResponse {
  status: number;
  contentType: string;
  body: Buffer | string;
}

export interface GatewayPairing {
  desk: PairingDesk;
  devices: PairedDevices;
}

/** The three calls of the encrypted sync (core/sync/DesktopSyncHub). The cipher, not the HTTP layer, authenticates them. */
export interface SyncRoutes {
  completePairing(answer: PairingAnswer): Promise<{ deviceId: string; deviceName: string }>;
  /** `origin` is the address the call came from; sessions are kept per address (#209). */
  hello(deviceId: string, phoneNonce: string, origin?: string): Promise<{ sessionId: string; desktopNonce: string }>;
  round(sessionId: string, message: SealedMessage): Promise<SealedMessage>;
  pdf(sessionId: string, message: SealedMessage): Promise<SealedMessage>;
}

export interface GatewayOptions {
  commands: CommandRegistry;
  /** Who a bearer token belongs to, or null. */
  authenticate: (token: string) => RemotePrincipal | null;
  /** Present on the LAN server; the local channel pairs nobody. */
  pairing?: GatewayPairing;
  /** Present on the LAN server once sync is set up; the local channel never syncs. */
  sync?: SyncRoutes;
  /**
   * Hide the message of internal failures, which may name files of this computer. On for the LAN;
   * off for the local channel, whose caller is the same person on the same machine.
   */
  hideInternalErrors?: boolean;
  now?: () => number;
}

const COMMAND_PREFIX = '/api/commands/';
const SYNC_PREFIX = '/api/sync/';
const WINDOW_MS = 60_000;
const MAX_FAILURES = 10;
/** A sync of a big library opens a session per round (500 changes each); this is room for several in a minute. */
const MAX_HELLOS = 30;
const STATUS_BY_CODE: Record<string, number> = {
  ERR_UNKNOWN_COMMAND: 404,
  ERR_REMOTE_FORBIDDEN: 403,
  ERR_LIBRARY_IN_USE: 409,
  ERR_REMOTE_UNAUTHORIZED: 401,
  ERR_PAIRING_REFUSED: 403,
  ERR_REMOTE_THROTTLED: 429,
  ERR_REMOTE_NOT_FOUND: 404,
  ERR_SYNC_REFUSED: 403,
};
const STATUS_BY_TYPE: Record<string, number> = { USER_ERROR: 400, VALIDATION_ERROR: 400, NETWORK_ERROR: 502 };

const remoteError = (code: string, problem: string, expected: string) =>
  new AppError(code, 'VALIDATION_ERROR', `[${code}] ${problem}. Expected shape: ${expected}.`);

const tooManyAttempts = (address: string) =>
  remoteError(
    'ERR_REMOTE_THROTTLED',
    `Tentativas demais a partir de ${address}`,
    'esperar um minuto antes de tentar de novo',
  );

const syncRefused = (problem: string) =>
  remoteError('ERR_SYNC_REFUSED', problem, 'um aparelho pareado com uma sessão aberta');

/**
 * What a phone may read of a failed sync call. An AppError and a plain `new Error(...)` thrown by the sync code
 * (not paired, replay, expired: reasons written for the person) go through; anything else (a TypeError from a
 * malformed body, SQLite, the file system) may name tables or paths of this computer, so the phone gets a generic
 * text and the detail goes to the log (#207 review, P1).
 */
function syncFailure(error: unknown, step: string): AppError {
  if (error instanceof AppError) return error;
  if (isDeliberateRefusal(error)) return syncRefused(error.message);
  const detail = error instanceof Error ? { name: error.name, message: error.message, stack: error.stack } : { error };
  console.error(JSON.stringify({ level: 'error', event: 'sync_route_failed', step, ...detail }));
  return syncRefused(`Falha interna ao sincronizar (passo "${step}"); o detalhe está no registro do computador`);
}

const isDeliberateRefusal = (error: unknown): error is Error =>
  error instanceof Error && Object.getPrototypeOf(error) === Error.prototype && !('code' in error);

const json = (status: number, document: object): GatewayResponse => ({
  status,
  contentType: 'application/json; charset=utf-8',
  body: JSON.stringify(document),
});

/**
 * The HTTP face of the command registry, free of any server: it turns a request into a response.
 * The LAN server (paired phones, HTTPS) and the local channel (the CLI on this computer) are two
 * instances with different `authenticate`; what each caller may run is in remoteAccessPolicy.
 *
 *   GET  /api/ping              -> { ok, result: { app } }             no token
 *   POST /api/pair              -> { ok, result: { token, deviceId } }  one-time code, LAN only
 *   GET  /api/commands          -> { ok, result: [{ name, file? }] }    Authorization: Bearer <token>
 *   POST /api/commands/<name>   -> { ok, result } | bytes               Authorization: Bearer <token>
 *   POST /api/sync/pair         -> { ok, result: { deviceId, deviceName } }   body { answer }
 *   POST /api/sync/hello        -> { ok, result: { sessionId, desktopNonce } } body { deviceId, phoneNonce }
 *   POST /api/sync/round        -> { ok, result: SealedMessage }              body { sessionId, message }
 *   POST /api/sync/pdf          -> { ok, result: SealedMessage }              body { sessionId, message }
 *
 * Usage:
 *   const gateway = new RemoteGateway({ commands, authenticate, pairing: { desk, devices } });
 *   const response = await gateway.handle(request);
 */
export class RemoteGateway {
  private readonly failures: AttemptWindow;
  private readonly hellos: AttemptWindow;

  constructor(private readonly options: GatewayOptions) {
    const now = options.now ?? Date.now;
    this.failures = new AttemptWindow(WINDOW_MS, now);
    this.hellos = new AttemptWindow(WINDOW_MS, now);
  }

  /** Never throws: every failure becomes a JSON error with a status. */
  async handle(request: GatewayRequest): Promise<GatewayResponse> {
    try {
      return await this.route(request);
    } catch (error) {
      return this.failure(error);
    }
  }

  private route(request: GatewayRequest): GatewayResponse | Promise<GatewayResponse> {
    const { method, path } = request;
    if (method === 'GET' && path === '/api/ping') return json(200, { ok: true, result: { app: 'emmas-librarian' } });
    if (method === 'POST' && path === '/api/pair') return this.pair(request);
    if (method === 'POST' && path.startsWith(SYNC_PREFIX)) return this.runSync(request);
    if (method === 'GET' && path === '/api/commands') return this.listCommands(request);
    if (method === 'POST' && path.startsWith(COMMAND_PREFIX)) return this.runCommand(request);
    throw remoteError(
      'ERR_REMOTE_NOT_FOUND',
      `Rota desconhecida. Offending value: "${method} ${path}"`,
      'POST /api/commands/<comando>',
    );
  }

  private pair(request: GatewayRequest): GatewayResponse {
    const { pairing } = this.options;
    this.refuseThrottled(request.remoteAddress);
    const { code, deviceName } = readJsonBody(request) as { code?: unknown; deviceName?: unknown };
    if (!pairing || !pairing.desk.redeem(code)) {
      this.noteFailure(request.remoteAddress);
      throw remoteError(
        'ERR_PAIRING_REFUSED',
        'Código de pareamento inválido ou vencido',
        'o código do QR aberto agora no aplicativo',
      );
    }
    const { device, token } = pairing.devices.add(deviceName);
    return json(200, { ok: true, result: { token, deviceId: device.id, deviceName: device.name } });
  }

  private async runSync(request: GatewayRequest): Promise<GatewayResponse> {
    const { sync } = this.options;
    this.refuseThrottled(request.remoteAddress);
    if (!sync) throw syncRefused('A sincronização com o celular não está configurada neste computador');
    const body = readJsonBody(request) as { [key: string]: unknown };
    const step = request.path.slice(SYNC_PREFIX.length);
    if (step === 'hello') this.countHello(request.remoteAddress);
    try {
      return json(200, { ok: true, result: await this.callSync(sync, step, body, request.remoteAddress) });
    } catch (error) {
      this.noteFailure(request.remoteAddress);
      throw syncFailure(error, step);
    }
  }

  private callSync(sync: SyncRoutes, step: string, body: { [key: string]: unknown }, origin: string): Promise<object> {
    if (step === 'pair') return sync.completePairing(body.answer as PairingAnswer);
    if (step === 'hello') return sync.hello(String(body.deviceId), String(body.phoneNonce), origin);
    if (step === 'round') return sync.round(String(body.sessionId), body.message as SealedMessage);
    if (step === 'pdf') return sync.pdf(String(body.sessionId), body.message as SealedMessage);
    throw remoteError(
      'ERR_REMOTE_NOT_FOUND',
      `Passo de sincronização desconhecido. Offending value: "${step}"`,
      'pair, hello, round ou pdf',
    );
  }

  private listCommands(request: GatewayRequest): GatewayResponse {
    const principal = this.requirePrincipal(request);
    return json(200, { ok: true, result: listRemoteCommands(this.options.commands, principal) });
  }

  private async runCommand(request: GatewayRequest): Promise<GatewayResponse> {
    const principal = this.requirePrincipal(request);
    const name = commandNameOf(request.path);
    const given = argumentsOf(readJsonBody(request));
    const { command, args } = authorizeRemoteCommand(this.options.commands, principal, name, given);
    const result = await command.run(...(args as never[]));
    if (Buffer.isBuffer(result)) return { status: 200, contentType: 'application/octet-stream', body: result };
    return json(200, { ok: true, result: result ?? null });
  }

  private requirePrincipal(request: GatewayRequest): RemotePrincipal {
    this.refuseThrottled(request.remoteAddress);
    const token = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    const principal = token ? this.options.authenticate(token) : null;
    if (principal) return principal;
    this.noteFailure(request.remoteAddress);
    throw remoteError(
      'ERR_REMOTE_UNAUTHORIZED',
      'Token ausente, inválido ou revogado',
      'o cabeçalho Authorization: Bearer <token do dispositivo>',
    );
  }

  // Ten wrong tokens or codes from one address in a minute and it waits: guessing must not be cheap.
  private refuseThrottled(address: string): void {
    if (this.failures.count(address) < MAX_FAILURES) return;
    throw tooManyAttempts(address);
  }

  private noteFailure(address: string): void {
    this.failures.note(address);
  }

  /**
   * A hello that succeeds is no failure, yet each one opens a session and derives a key. Whoever knows a device id
   * (it travels in the clear) could keep the computer at it; the sessions of the phone itself are safe from this
   * address because the hub keeps them per address (#209).
   */
  private countHello(address: string): void {
    if (this.hellos.count(address) >= MAX_HELLOS) throw tooManyAttempts(address);
    this.hellos.note(address);
  }

  private failure(error: unknown): GatewayResponse {
    const { code, type, message } = shellFailureFrom(error);
    const status = STATUS_BY_CODE[code] ?? STATUS_BY_TYPE[type] ?? 500;
    const hidden = status === 500 && this.options.hideInternalErrors;
    const shown = hidden ? 'Erro interno ao executar o comando.' : message;
    return json(status, { ok: false, error: { code, type, message: shown } });
  }
}

// application/json is not a "simple" content type: a web page of another origin cannot send it without a
// CORS preflight, which this server never answers. That keeps other sites from calling it through a browser.
function readJsonBody(request: GatewayRequest): unknown {
  const contentType = request.headers['content-type'] ?? '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    throw remoteError(
      'ERR_REMOTE_BAD_REQUEST',
      `Content-Type inválido. Offending value: "${contentType}"`,
      'application/json',
    );
  }
  try {
    return request.body.length === 0 ? {} : JSON.parse(request.body.toString('utf8'));
  } catch {
    throw remoteError(
      'ERR_REMOTE_BAD_REQUEST',
      'O corpo não é JSON válido',
      'um objeto JSON, por exemplo {"args":[3]}',
    );
  }
}

// A malformed escape ("%E0%A4%A") makes decodeURIComponent throw a URIError, which would come out as a 500 for what is a
// bad request (#189 review).
function commandNameOf(path: string): string {
  const encoded = path.slice(COMMAND_PREFIX.length);
  try {
    return decodeURIComponent(encoded);
  } catch {
    throw remoteError(
      'ERR_REMOTE_BAD_REQUEST',
      `O nome do comando tem uma sequência % inválida. Offending value: "${encoded}"`,
      'um nome de comando, por exemplo projects%3AgetAll',
    );
  }
}

function argumentsOf(body: unknown): unknown[] {
  const args = (body as { args?: unknown } | null)?.args ?? [];
  if (Array.isArray(args)) return args;
  throw remoteError(
    'ERR_REMOTE_BAD_REQUEST',
    `"args" inválido. Offending value: ${JSON.stringify(args)}`,
    'um array com os argumentos do comando',
  );
}
