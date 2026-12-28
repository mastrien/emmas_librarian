import { firstAuthorSurname } from '../../../utils/authors';
import type { CitableArticle } from '../../../utils/cslMetadata';

export type CitationSortOrder = 'author' | 'year';

// Bibliographies are ordered by surname. Each one is read once, not at every comparison.
function sortedByAuthor(articles: CitableArticle[]): CitableArticle[] {
  return articles
    .map((article) => ({ article, surname: firstAuthorSurname(article) ?? '' }))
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
