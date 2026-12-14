/** The kinds of AI work the person can cancel; each "Cancelar" stops only its own. */
export type AiScope = 'summary' | 'metadata' | 'extraction' | 'ask' | 'screening' | 'index';

/** The message of the error a cancelled call fails with; it crosses IPC inside the error text. */
export const AI_CANCELLED = 'AI_CANCELLED';

/**
 * Whether a call failed because the person cancelled it, which is not something to report.
 *
 * @example if (isAiCancelled(err)) return;
 */
export function isAiCancelled(err: unknown): boolean {
  const message = (err as { message?: unknown } | null)?.message ?? err;
  return typeof message === 'string' && message.includes(AI_CANCELLED);
}
