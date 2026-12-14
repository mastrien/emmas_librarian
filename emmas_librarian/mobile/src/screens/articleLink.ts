import type { Article } from '../../../src/types';

/**
 * How a diary page cites an article: a Markdown link to its DOI, which the computer and the phone both draw; the
 * title alone when there is no DOI (there is no link to an article of the library itself).
 *
 * @example articleLink({ title: 'Ansiedade', doi: '10.1/x' }) // '[Ansiedade](<https://doi.org/10.1/x>)'
 */
export function articleLink(article: Pick<Article, 'title' | 'doi'>): string {
  const title = article.title.replace(/[[\]]/g, '\\$&');
  return article.doi ? `[${title}](<https://doi.org/${article.doi}>)` : `*${article.title}*`;
}

/** @example insertAt('ab', 1, 'X') // 'aXb' */
export const insertAt = (text: string, at: number, piece: string): string => text.slice(0, at) + piece + text.slice(at);
