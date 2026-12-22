import type { QueryTranslationResult } from '../../src/types';
import { isSearchBase, SEARCH_LIMITS } from '../../src/utils/searchLimits';
import { AppError } from '../errors/AppError';

const SHAPE = `{ <base>: "consulta" }, com bases entre ${Object.keys(SEARCH_LIMITS).join(', ')}`;

function refuse(problem: string, value: unknown, expected: string): never {
  throw new AppError(
    'ERR_INVALID_SEARCH_QUERY',
    'VALIDATION_ERROR',
    `[ERR_INVALID_SEARCH_QUERY] ${problem}. Offending value: ${JSON.stringify(value)}. Expected shape: ${expected}.`,
  );
}

const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isTranslation = (value: unknown): value is QueryTranslationResult =>
  isObject(value) && 'query' in value && typeof value.query === 'string';

function readQuery(base: string, value: unknown): string {
  if (!isSearchBase(base)) refuse('Base de busca desconhecida', base, SHAPE);
  if (typeof value === 'string') return value;
  if (!isTranslation(value)) refuse(`Consulta inválida para ${base}`, value, SHAPE);
  // The search page also stops here: searching the other bases alone would look like a complete search.
  if (value.isValid === false) {
    refuse(
      `${base} não aceita esta busca: ${value.error ?? 'sem motivo informado'}`,
      value,
      `outra consulta para ${base}, ou o mapa sem ela`,
    );
  }
  return value.query;
}

/**
 * The query of each base as `search:preview` runs it. Takes texts, or what `search:translateQuery` answered: its
 * objects used to reach the bases as "[object Object]", which found thousands of unrelated articles (#204).
 *
 * @example readQueryMap({ arxiv: { query: 'ti:rag', isValid: true } }) // { arxiv: 'ti:rag' }
 */
export function readQueryMap(queryMap: unknown): Record<string, string> {
  if (!isObject(queryMap)) refuse('Mapa de consultas inválido', queryMap, SHAPE);
  return Object.fromEntries(Object.entries(queryMap).map(([base, value]) => [base, readQuery(base, value)]));
}
