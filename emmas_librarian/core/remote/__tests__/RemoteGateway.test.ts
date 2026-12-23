// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest';
import { IpcChannel } from '../../../src/types';
import { CommandRegistry } from '../../commands/CommandRegistry';
import { RemoteGateway, type GatewayRequest, type GatewayResponse } from '../RemoteGateway';

const TOKEN = 'token-desta-execucao';
let clock: number;
let commands: CommandRegistry;
let gateway: RemoteGateway;
let ran: string[];

const request = (
  method: string,
  route: string,
  body?: unknown,
  extra: Partial<GatewayRequest> = {},
): GatewayRequest => ({
  method,
  path: route,
  headers: { 'content-type': 'application/json' },
  body: Buffer.from(body === undefined ? '' : JSON.stringify(body)),
  remoteAddress: '192.168.0.20',
  ...extra,
});
const withToken = (token: string, extra: Record<string, string> = {}) => ({
  headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...extra },
});
const parsed = (response: GatewayResponse) => JSON.parse(String(response.body));
const command = (token: string, name: string, args?: unknown[]) =>
  gateway.handle(request('POST', `/api/commands/${name}`, args ? { args } : undefined, withToken(token)));

beforeEach(() => {
  clock = Date.parse('2026-11-14T10:00:00.000Z');
  ran = [];
  commands = new CommandRegistry();
  commands.add(IpcChannel.PROJECTS_GET_ALL, () => [{ id: 1, name: 'Tese' }]);
  commands.add(IpcChannel.DIARY_SAVE, (...args: unknown[]) => void ran.push(`diary(${args.join(', ')})`));
  commands.add(IpcChannel.SETTINGS_GET, (_key: string) => 'sk-segredo');
  commands.add(IpcChannel.PDF_GET, () => Buffer.from('%PDF-1.4'));
  commands.add(IpcChannel.ARTICLES_GET_ONE, (id: number) => {
    if (id === 404) throw new Error('[ERR_NOT_FOUND] Artigo não encontrado. Offending value: id=404');
    throw new Error('EACCES: permission denied, open /home/ana/segredo.db');
  });
  gateway = new RemoteGateway({ cli: { commands, accepts: (token) => token === TOKEN }, now: () => clock });
});

describe('RemoteGateway: ping and unknown routes', () => {
  it('answers a ping without a token, saying only which app this is', async () => {
    const response = await gateway.handle(request('GET', '/api/ping'));

    expect(response.status).toBe(200);
    expect(parsed(response)).toEqual({ ok: true, result: { app: 'emmas-librarian' } });
  });

  it.each([
    ['GET', '/'],
    ['GET', '/api/commands/projects:getAll'],
    ['PUT', '/api/commands'],
    ['POST', '/api/pair'],
  ])('answers 404 for %s %s', async (method, route) => {
    const response = await gateway.handle(request(method, route));

    expect(response.status).toBe(404);
    expect(parsed(response).error.code).toBe('ERR_REMOTE_NOT_FOUND');
  });
});

describe('RemoteGateway: commands', () => {
  it('runs an allowed command for who has the token and answers its result', async () => {
    const response = await command(TOKEN, IpcChannel.PROJECTS_GET_ALL);

    expect(response).toMatchObject({ status: 200, contentType: 'application/json; charset=utf-8' });
    expect(parsed(response)).toEqual({ ok: true, result: [{ id: 1, name: 'Tese' }] });
  });

  it('passes the arguments of the body and answers null for a command that answers nothing', async () => {
    const response = await command(TOKEN, IpcChannel.DIARY_SAVE, [3, '2026-11-14', 'li dois artigos']);

    expect(parsed(response)).toEqual({ ok: true, result: null });
    expect(ran).toEqual(['diary(3, 2026-11-14, li dois artigos)']);
  });

  it('answers bytes as they are', async () => {
    commands.add(IpcChannel.EXPORT_CSV, () => Buffer.from('id;titulo'));

    const response = await command(TOKEN, IpcChannel.EXPORT_CSV, []);

    expect(response.contentType).toBe('application/octet-stream');
    expect(response.body).toEqual(Buffer.from('id;titulo'));
  });

  it.each([
    ['no token', {}],
    ['a token nobody was given', { authorization: 'Bearer inventado' }],
    ['another scheme', { authorization: 'Basic abc' }],
  ])('answers 401 with %s and runs nothing', async (_label, headers) => {
    const response = await gateway.handle(
      request(
        'POST',
        `/api/commands/${IpcChannel.DIARY_SAVE}`,
        { args: [1] },
        {
          headers: { 'content-type': 'application/json', ...headers },
        },
      ),
    );

    expect(response.status).toBe(401);
    expect(parsed(response).error.code).toBe('ERR_REMOTE_UNAUTHORIZED');
    expect(ran).toEqual([]);
  });

  it('answers 404 for a command that does not exist', async () => {
    expect((await command(TOKEN, 'nope')).status).toBe(404);
  });

  it('answers 400 with the message when the command rejects its input', async () => {
    const response = await command(TOKEN, IpcChannel.ARTICLES_GET_ONE, [404]);

    expect(response.status).toBe(400);
    expect(parsed(response).error).toMatchObject({ code: 'ERR_NOT_FOUND' });
    expect(parsed(response).error.message).toContain('id=404');
  });

  it('answers 500 with the message in full: who runs the CLI is at this computer', async () => {
    const response = await command(TOKEN, IpcChannel.ARTICLES_GET_ONE, [1]);

    expect(response.status).toBe(500);
    expect(parsed(response).error.message).toContain('/home/ana/segredo.db');
  });

  it.each([
    ['text/plain', '{"args":[]}', 'Content-Type inválido'],
    ['application/json', '{not json', 'não é JSON válido'],
    ['application/json', '{"args":"x"}', '"args" inválido'],
  ])('answers 400 for a %s body %s', async (contentType, body, problem) => {
    const response = await gateway.handle({
      ...request('POST', `/api/commands/${IpcChannel.PROJECTS_GET_ALL}`),
      headers: { 'content-type': contentType, authorization: `Bearer ${TOKEN}` },
      body: Buffer.from(body),
    });

    expect(response.status).toBe(400);
    expect(parsed(response).error.message).toContain(problem);
  });
});

describe('RemoteGateway: what the CLI may run', () => {
  it('refuses desktop-only commands like the CLI itself does', async () => {
    const response = await command(TOKEN, IpcChannel.PDF_GET, [1]);

    expect(response.status).toBe(400);
    expect(parsed(response).error.code).toBe('ERR_GUI_ONLY');
  });

  it('answers 400, not 500, for a command name with a malformed percent escape', async () => {
    const response = await command(TOKEN, '%E0%A4%A', []);

    expect(response.status).toBe(400);
    expect(parsed(response).error.code).toBe('ERR_REMOTE_BAD_REQUEST');
    expect(parsed(response).error.message).toContain('%E0%A4%A');
  });

  it('lists the terminal commands, only to who has the token', async () => {
    const listed = await gateway.handle(request('GET', '/api/commands', undefined, withToken(TOKEN)));

    const names = (parsed(listed).result as { name: string }[]).map((info) => info.name);
    expect(names).toContain(IpcChannel.SETTINGS_GET);
    expect(names).not.toContain(IpcChannel.PDF_GET);
    expect((await gateway.handle(request('GET', '/api/commands'))).status).toBe(401);
  });
});

describe('RemoteGateway: the phone port, which has no CLI access', () => {
  it.each([
    ['GET', '/api/commands'],
    ['POST', `/api/commands/${IpcChannel.PROJECTS_GET_ALL}`],
  ])('has no %s %s, whatever the token', async (method, route) => {
    const response = await new RemoteGateway({}).handle(request(method, route, {}, withToken(TOKEN)));

    expect(response.status).toBe(404);
    expect(parsed(response).error.message).toContain('Expected shape: POST /api/sync/');
  });

  it('hides an unexpected failure, which may name files of this computer', async () => {
    const now = () => {
      throw new Error('EACCES: permission denied, open /home/ana/segredo.db');
    };

    const response = await new RemoteGateway({ now }).handle(request('POST', '/api/sync/hello', {}));

    expect(response.status).toBe(500);
    expect(String(response.body)).not.toContain('/home/ana');
  });
});

describe('RemoteGateway: throttling of wrong tokens', () => {
  const wrongToken = () => command('inventado', IpcChannel.PROJECTS_GET_ALL);

  it('makes an address wait after ten failures in a minute, even with a valid token', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) await wrongToken();

    expect((await wrongToken()).status).toBe(429);
    expect((await command(TOKEN, IpcChannel.PROJECTS_GET_ALL)).status).toBe(429);
  });

  it('lets the address back in after the minute, and never held other addresses', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) await wrongToken();
    const elsewhere = { ...withToken(TOKEN), remoteAddress: '192.168.0.99' };

    expect(
      (await gateway.handle(request('POST', `/api/commands/${IpcChannel.PROJECTS_GET_ALL}`, {}, elsewhere))).status,
    ).toBe(200);
    clock += 61_000;
    expect((await command(TOKEN, IpcChannel.PROJECTS_GET_ALL)).status).toBe(200);
  });
});
