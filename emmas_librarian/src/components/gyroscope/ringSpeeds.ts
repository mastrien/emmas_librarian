/** Estado da IA para controlar a semântica de cada anel. */
export type GyroAiState = 'idle' | 'thinking' | 'speaking';

/** Velocidades dos anéis: [interno, meio, exterior]. */
export type RingSpeeds = [number, number, number];

/** Experimento (Emma): a aceleração periódica do anel interno roda 2x mais rápido. O giro em repouso não mudou. */
const INNER_BURST_SPEEDUP = 2;
/** Experimento (Emma): os movimentos do carregamento (pensando, respondendo) rodam 5x mais rápido que os de antes. */
const LOADING_SPEEDUP = 5;
/** Quanto um anel acelera, em relação ao giro em repouso, quando é a vez dele. */
const BURST = 2.5;

/**
 * A velocidade que cada anel procura no instante `time` (s): o interno acelera 2 s a cada 10 s, o do meio enquanto a
 * IA pensa e o exterior enquanto ela responde.
 *
 * @example ringSpeedTargets(12, 'thinking') // [1, 12.5, 1]
 */
export function ringSpeedTargets(time: number, state: GyroAiState, speed = 1): RingSpeeds {
  const inner = time % 10 < 2 ? BURST * INNER_BURST_SPEEDUP : 1;
  const middle = state === 'thinking' ? BURST * LOADING_SPEEDUP : 1;
  const outer = state === 'speaking' ? BURST * LOADING_SPEEDUP : 1;
  return [inner * speed, middle * speed, outer * speed];
}
