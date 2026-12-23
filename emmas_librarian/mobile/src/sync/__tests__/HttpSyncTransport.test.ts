import { describe, it, expect } from 'vitest';
import { ComputerUnreachableError, HttpSyncTransport, SyncRefusedError } from '../HttpSyncTransport';

const answering = (status: number, body: object) =>
  new HttpSyncTransport('http://192.168.0.10:47811', async () => new Response(JSON.stringify(body), { status }));

describe('HttpSyncTransport', () => {
  it('says which address did not answer, and what to check, when the network fails', async () => {
    const cause = new Error('Host unreachable');
    const transport = new HttpSyncTransport('http://192.168.0.10:47811', async () => {
      throw cause;
    });

    const failure = await transport.hello('d1', 'n').catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ComputerUnreachableError);
    expect((failure as Error).message).toContain('O computador não respondeu em 192.168.0.10:47811.');
    expect((failure as Error).cause).toBe(cause);
  });

  it('keeps the reason of a computer that answered and refused', async () => {
    const error = { code: 'ERR_SYNC_REFUSED', message: 'pareie de novo' };

    const failure = await answering(403, { ok: false, error })
      .hello('d1', 'n')
      .catch((reason: unknown) => reason);

    expect(failure).toBeInstanceOf(SyncRefusedError);
    expect(failure).toMatchObject({ code: 'ERR_SYNC_REFUSED', message: 'pareie de novo', status: 403 });
  });
});
