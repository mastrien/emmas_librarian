import { AsyncLocalStorage } from 'async_hooks';
import { AI_CANCELLED, type AiScope } from '../../../src/utils/aiCancel';

// The signal of the AI operation that is running. It travels with the async chain, so the gateways and the embedding
// calls, several layers down, can abort their request without every signature in between carrying it.
const running = new AsyncLocalStorage<AbortSignal>();

/**
 * The abort signal of the AI operation this code is part of, if any: give it to every request to a provider.
 *
 * @example await fetch(url, { method: 'POST', signal: aiSignal() })
 */
export const aiSignal = (): AbortSignal | undefined => running.getStore();

/**
 * The AI operations in progress, so "Cancelar" can stop them (Arca 205). A provider that never answers no longer
 * leaves the screen waiting forever.
 *
 * @example requests.run('summary', () => ai.generateSummary(id, path)); requests.cancel('summary');
 */
export class AiRequests {
  private readonly active = new Map<AiScope, Set<AbortController>>();

  /** Runs an operation that `cancel(scope)` can stop; it then fails at once with `AI_CANCELLED`. */
  async run<T>(scope: AiScope, work: () => Promise<T>): Promise<T> {
    const controller = new AbortController();
    const controllers = this.active.get(scope) ?? new Set<AbortController>();
    this.active.set(scope, controllers.add(controller));
    // Rejecting here too covers work that cannot be aborted, like the local embedding model.
    const cancelled = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(new Error(AI_CANCELLED)), { once: true });
    });
    try {
      return await Promise.race([running.run(controller.signal, work), cancelled]);
    } finally {
      controllers.delete(controller);
    }
  }

  /** Stops every operation of one kind; the others go on. */
  cancel(scope: AiScope): void {
    for (const controller of this.active.get(scope) ?? []) controller.abort();
  }
}
