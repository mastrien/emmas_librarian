// @vitest-environment node
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { postJson } from '../postJson';

/** A local server that answers each POST with what `reply` does, and remembers the bodies it got. */
class ScriptedServer {
  readonly bodies: string[] = [];
  private readonly server: http.Server;

  constructor(reply: (response: http.ServerResponse) => void) {
    this.server = http.createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        this.bodies.push(Buffer.concat(chunks).toString());
        reply(response);
      });
    });
  }

  async start(): Promise<string> {
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  stop(): Promise<void> {
    this.server.closeAllConnections();
    return new Promise((resolve) => this.server.close(() => resolve()));
  }
}

let running: ScriptedServer | undefined;
afterEach(async () => {
  await running?.stop();
  running = undefined;
});

describe('postJson', () => {
  it('sends the body as written and gives back the status and the text, accents included', async () => {
    running = new ScriptedServer((response) => response.writeHead(201).end('{"resposta":"ação"}'));
    const answer = await postJson(await running.start(), '{"pergunta":"situação"}', 5_000);
    expect(answer).toEqual({ status: 201, text: '{"resposta":"ação"}' });
    expect(running.bodies).toEqual(['{"pergunta":"situação"}']);
  });

  it('gives up with the limit in the message when no headers arrive', async () => {
    running = new ScriptedServer(() => undefined);
    await expect(postJson(await running.start(), '{}', 50)).rejects.toThrow('no answer in 50 ms');
  });

  it('also gives up when the answer stops halfway', async () => {
    running = new ScriptedServer((response) => response.writeHead(200).write('{"metade":'));
    await expect(postJson(await running.start(), '{}', 50)).rejects.toThrow();
  });

  it('fails when nothing listens on the port', async () => {
    const closed = new ScriptedServer(() => undefined);
    const url = await closed.start();
    await closed.stop();
    await expect(postJson(url, '{}', 5_000)).rejects.toThrow(/ECONNREFUSED/);
  });
});
