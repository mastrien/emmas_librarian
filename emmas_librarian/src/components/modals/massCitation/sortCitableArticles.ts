import { articleAuthorNames, nameParts } from '../../../utils/authors';
import type { CitableArticle } from '../../../utils/cslMetadata';

export type CitationSortOrder = 'author' | 'year';

// Bibliographies are ordered by surname, so compare the first author's family name (literal for institutions).
function firstAuthorSurname(article: CitableArticle): string {
  const [first] = articleAuthorNames(article);
  return first ? nameParts(first).family : '';
}

// The surnames are read once each, not at every comparison.
function sortedByAuthor(articles: CitableArticle[]): CitableArticle[] {
  return articles
    .map((article) => ({ article, surname: firstAuthorSurname(article) }))
    .sort((a, b) => a.surname.localeCompare(b.surname, 'pt-BR'))
    .map(({ article }) => article);
}

// Articles without a year sort first, as year 0.
const byYear = (a: CitableArticle, b: CitableArticle) => (parseInt(a.year) || 0) - (parseInt(b.year) || 0);

/**
 * A sorted copy of the articles for the reference list.
 *
 * Usage:
 *   const ordered = sortCitableArticles(articles, 'year');
 */
export function sortCitableArticles(articles: CitableArticle[], order: CitationSortOrder): CitableArticle[] {
  return order === 'author' ? sortedByAuthor(articles) : [...articles].sort(byYear);
}
