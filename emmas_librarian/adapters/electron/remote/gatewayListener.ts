import type { IncomingMessage, RequestListener, ServerResponse } from 'http';
import type { GatewayRequest, GatewayResponse, RemoteGateway } from '../../../core/remote/RemoteGateway';
import { syncAnswerHeaders, syncPreflightHeaders, type SyncCorsOptions } from './syncCors';

/** Bodies are command arguments (a diary page at most); anything bigger is not a legitimate request. */
export const MAX_BODY_BYTES = 1_000_000;

export interface GatewayListenerOptions {
  /** Set only on the sync port: lets the phone app's WebView (another origin) call /api/sync/* (#208). */
  syncCors?: SyncCorsOptions;
}

const TOO_LARGE: GatewayResponse = {
  status: 413,
  contentType: 'application/json; charset=utf-8',
  body: JSON.stringify({
    ok: false,
    error: {
      code: 'ERR_REMOTE_TOO_LARGE',
      type: 'VALIDATION_ERROR',
      message: `[ERR_REMOTE_TOO_LARGE] Corpo grande demais. Expected shape: até ${MAX_BODY_BYTES} bytes.`,
    },
  }),
};

/** The body of a request, or null when it passes the limit (the rest is not read). */
function readBody(req: IncomingMessage): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) return resolve(null);
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const pathOf = (req: IncomingMessage) => new URL(req.url ?? '/', 'http://localhost').pathname;

const firstValue = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

function gatewayRequestOf(req: IncomingMessage, body: Buffer): GatewayRequest {
  const headers = Object.fromEntries(Object.entries(req.headers).map(([name, value]) => [name, firstValue(value)]));
  return {
    method: req.method ?? 'GET',
    path: pathOf(req),
    headers,
    body,
    remoteAddress: req.socket.remoteAddress ?? 'unknown',
  };
}

function send(res: ServerResponse, response: GatewayResponse, extraHeaders: { [name: string]: string } = {}): void {
  const body = Buffer.isBuffer(response.body) ? response.body : Buffer.from(response.body, 'utf8');
  res.writeHead(response.status, {
    'Content-Type': response.contentType,
    'Content-Length': body.length,
    // Library data must not linger in a browser's or a proxy's cache.
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * Plugs a RemoteGateway into a Node HTTP server.
 *
 * Usage:
 *   http.createServer(gatewayListener(gateway)).listen(port);
 */
export function gatewayListener(gateway: RemoteGateway, options: GatewayListenerOptions = {}): RequestListener {
  return (req, res) => {
    void (async () => {
      const preflight = syncPreflightHeaders(req, options.syncCors);
      if (preflight) return void res.writeHead(204, preflight).end();
      const body = await readBody(req);
      const answer = body === null ? TOO_LARGE : await gateway.handle(gatewayRequestOf(req, body));
      send(res, answer, syncAnswerHeaders(req, options.syncCors));
    })().catch(() => res.destroy());
  };
}
