// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { OpenAIGateway } from '../OpenAIGateway';
import { AiRequests, aiSignal } from '../aiRequests';
import { AI_CANCELLED } from '../../../../src/utils/aiCancel';

/** A provider that never answers; it remembers the signal it was given. */
class SilentProvider {
  signal?: AbortSignal;
  ask = (): Promise<string> => {
    this.signal = aiSignal();
    return new Promise(() => undefined);
  };
}

describe('AiRequests', () => {
  it('fails a cancelled operation at once and aborts the request under it', async () => {
    const requests = new AiRequests();
    const provider = new SilentProvider();
    const answer = requests.run('summary', async () => provider.ask());

    requests.cancel('summary');

    await expect(answer).rejects.toThrow(AI_CANCELLED);
    expect(provider.signal?.aborted).toBe(true);
  });

  it('leaves the other kinds running', async () => {
    const requests = new AiRequests();
    const provider = new SilentProvider();
    void requests.run('ask', async () => provider.ask());

    requests.cancel('summary');
    await Promise.resolve();

    expect(provider.signal?.aborted).toBe(false);
  });

  it('gives a new signal after a cancel, and the result of work that finishes', async () => {
    const requests = new AiRequests();
    requests.cancel('summary');

    const answer = await requests.run('summary', async () => (aiSignal()?.aborted ? 'aborted' : 'fine'));

    expect(answer).toBe('fine');
  });

  it('aborts the request a gateway has in flight', async () => {
    const requests = new AiRequests();
    let sent: AbortSignal | null | undefined;
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) => {
      sent = init.signal;
      return new Promise(() => undefined);
    });
    const answer = requests.run('ask', () => new OpenAIGateway('key').complete('oi', 'm'));

    requests.cancel('ask');

    await expect(answer).rejects.toThrow(AI_CANCELLED);
    expect(sent?.aborted).toBe(true);
    vi.unstubAllGlobals();
  });

  it('has no signal outside an operation', () => {
    expect(aiSignal()).toBeUndefined();
  });
});
