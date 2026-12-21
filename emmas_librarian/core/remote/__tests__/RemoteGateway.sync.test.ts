// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CommandRegistry } from '../../commands/CommandRegistry';
import { RemoteGateway, type GatewayRequest, type GatewayResponse, type SyncRoutes } from '../RemoteGateway';
import type { PairingAnswer } from '../../sync/crypto/pairing';
import type { SealedMessage } from '../../sync/crypto/SecureChannel';

class FakeSyncRoutes implements SyncRoutes {
  public calls: string[] = [];
  public failWith: Error | null = null;
  public origins: (string | undefined)[] = [];

  public async completePairing(answer: PairingAnswer) {
    return this.record(`pair:${answer.deviceName}`, { deviceId: 'dev-1', deviceName: answer.deviceName });
  }
  public async hello(deviceId: string, phoneNonce: string, origin?: string) {
    this.origins.push(origin);
    return this.record(`hello:${deviceId}:${phoneNonce}`, { sessionId: 's-1', desktopNonce: 'n-1' });
  }
  public async round(sessionId: string, message: SealedMessage) {
    return this.record(`round:${sessionId}:${message.counter}`, message);
  }
  public async pdf(sessionId: string, message: SealedMessage) {
    return this.record(`pdf:${sessionId}:${message.counter}`, message);
  }
  private record<T>(call: string, result: T): T {
    this.calls.push(call);
    if (this.failWith) throw this.failWith;
    return result;
  }
}

let routes: FakeSyncRoutes;
let gateway: RemoteGateway;

const post = (route: string, body: unknown, contentType = 'application/json'): GatewayRequest => ({
  method: 'POST',
  path: route,
  headers: { 'content-type': contentType },
  body: Buffer.from(JSON.stringify(body)),
  remoteAddress: '192.168.0.20',
});
const parsed = (response: GatewayResponse) => JSON.parse(String(response.body));

beforeEach(() => {
  routes = new FakeSyncRoutes();
  gateway = new RemoteGateway({
    commands: new CommandRegistry(),
    authenticate: () => null,
    sync: routes,
    hideInternalErrors: true,
  });
});

/** What the gateway wrote to the error log, as parsed JSON lines. */
class ErrorLogCapture {
  public readonly lines: { [key: string]: unknown }[] = [];
  private readonly spy = vi.spyOn(console, 'error').mockImplementation((line: string) => {
    this.lines.push(JSON.parse(line) as { [key: string]: unknown });
  });
  public restore(): void {
    this.spy.mockRestore();
  }
}

describe('RemoteGateway: failures that are not the sync layer refusing (#207 review, P1)', () => {
  let errorLog: ErrorLogCapture;
  beforeEach(() => {
    errorLog = new ErrorLogCapture();
  });
  afterEach(() => errorLog.restore());

  it('does not repeat the TypeError of a malformed body (answer missing) to the network', async () => {
    const response = await gateway.handle(post('/api/sync/pair', {}));
    expect(response.status).toBe(403);
    expect(parsed(response).error.message).not.toContain('Cannot read properties');
    expect(parsed(response).error.message).toContain('Expected shape');
    expect(errorLog.lines).toMatchObject([{ event: 'sync_route_failed', step: 'pair', name: 'TypeError' }]);
    expect(String(errorLog.lines[0].message)).toContain('Cannot read properties');
  });

  it('hides an error that carries a code (SQLite, file system), which may name a table or a path', async () => {
    routes.failWith = Object.assign(new Error('ENOENT: no such file, open C:/Users/ana/a.pdf'), { code: 'ENOENT' });
    const response = await gateway.handle(post('/api/sync/hello', { deviceId: 'x', phoneNonce: 'n' }));
    expect(parsed(response).error.message).not.toContain('Users');
    expect(errorLog.lines).toHaveLength(1);
  });

  it('keeps the reason of the sync layer, and logs nothing for it', async () => {
    routes.failWith = new Error('Device "x" is not paired with this computer; pair it again.');
    const response = await gateway.handle(post('/api/sync/hello', { deviceId: 'x', phoneNonce: 'n' }));
    expect(parsed(response).error.message).toContain('is not paired');
    expect(errorLog.lines).toEqual([]);
  });
});

describe('RemoteGateway: limit on hellos (#209)', () => {
  let clock: number;
  const hello = (address = '192.168.0.20') =>
    gateway.handle({ ...post('/api/sync/hello', { deviceId: 'dev-1', phoneNonce: 'n' }), remoteAddress: address });

  beforeEach(() => {
    clock = 1_000_000;
    gateway = new RemoteGateway({
      commands: new CommandRegistry(),
      authenticate: () => null,
      sync: routes,
      now: () => clock,
    });
  });

  it('makes an address wait after thirty hellos in a minute even when they all succeed', async () => {
    for (let i = 0; i < 30; i += 1) expect((await hello()).status).toBe(200);

    expect((await hello()).status).toBe(429);
    expect(routes.calls).toHaveLength(30);
  });

  it('tells the sync layer which address the hello came from', async () => {
    await hello('192.168.0.77');
    expect(routes.origins).toEqual(['192.168.0.77']);
  });

  it('lets the address back in after the minute, and never held another address', async () => {
    for (let i = 0; i < 30; i += 1) await hello();

    expect((await hello('192.168.0.99')).status).toBe(200);
    clock += 61_000;
    expect((await hello()).status).toBe(200);
  });

  it('does not count the rounds of a session already open', async () => {
    await hello();
    for (let i = 0; i < 50; i += 1) {
      const round = post('/api/sync/round', { sessionId: 's-1', message: { version: 1, counter: i, ciphertext: 'x' } });
      expect((await gateway.handle(round)).status).toBe(200);
    }
    expect((await hello()).status).toBe(200);
  });
});

describe('RemoteGateway: encrypted sync routes', () => {
  it('pairs, opens a session and runs a round, with no bearer token', async () => {
    const pair = await gateway.handle(post('/api/sync/pair', { answer: { deviceName: 'Pixel' } }));
    const hello = await gateway.handle(post('/api/sync/hello', { deviceId: 'dev-1', phoneNonce: 'abc' }));
    const round = await gateway.handle(
      post('/api/sync/round', { sessionId: 's-1', message: { version: 1, counter: 3, ciphertext: 'x' } }),
    );

    expect(parsed(pair).result).toEqual({ deviceId: 'dev-1', deviceName: 'Pixel' });
    expect(parsed(hello).result).toEqual({ sessionId: 's-1', desktopNonce: 'n-1' });
    expect(parsed(round).result.counter).toBe(3);
    expect(routes.calls).toEqual(['pair:Pixel', 'hello:dev-1:abc', 'round:s-1:3']);
  });

  it('answers 404 for a step that does not exist, naming it', async () => {
    const response = await gateway.handle(post('/api/sync/format', {}));
    expect(response.status).toBe(404);
    expect(parsed(response).error.message).toContain('"format"');
  });

  it('answers 403 with the reason when the sync layer refuses', async () => {
    routes.failWith = new Error('Device "x" is not paired with this computer; pair it again.');
    const response = await gateway.handle(post('/api/sync/hello', { deviceId: 'x', phoneNonce: 'n' }));
    expect(response.status).toBe(403);
    expect(parsed(response).error).toMatchObject({ code: 'ERR_SYNC_REFUSED' });
    expect(parsed(response).error.message).toContain('is not paired');
  });

  it('answers 403 when sync is not set up on this computer', async () => {
    const bare = new RemoteGateway({ commands: new CommandRegistry(), authenticate: () => null });
    expect((await bare.handle(post('/api/sync/pair', {}))).status).toBe(403);
  });

  it('refuses a body that is not application/json, like every other route', async () => {
    const response = await gateway.handle(post('/api/sync/hello', {}, 'text/plain'));
    expect(response.status).toBe(400);
    expect(routes.calls).toEqual([]);
  });

  it('makes an address wait after ten refusals in a minute', async () => {
    routes.failWith = new Error('refused');
    for (let i = 0; i < 10; i += 1) await gateway.handle(post('/api/sync/hello', { deviceId: 'x', phoneNonce: 'n' }));
    const response = await gateway.handle(post('/api/sync/hello', { deviceId: 'x', phoneNonce: 'n' }));
    expect(response.status).toBe(429);
  });
});
