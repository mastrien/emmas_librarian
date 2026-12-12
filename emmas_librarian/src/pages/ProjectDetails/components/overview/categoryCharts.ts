import type { Article, ProjectCategory } from '../../../../types';
import { matrixCell } from '../categoriesTab/categoryMatrix';
import type { ProjectArticleCategory } from '../categoriesTab/categoryCells';
import type { RankedCount } from './overviewNumbers';

// The categories with a closed set of answers. Free text would make one bar per article (Arca 201).
const STRUCTURED = new Set(['boolean', 'enum', 'multiselect']);

export interface CategoryChart {
  title: string;
  rows: RankedCount[];
}

function answersOf(values: ProjectArticleCategory[], article: Article, category: ProjectCategory): string[] {
  const cell = matrixCell(values, article.id, category);
  if (cell.kind === 'yesno') return [cell.yes ? 'Sim' : 'Não'];
  return cell.kind === 'list' ? cell.items : [];
}

function rankedAnswers(answers: string[]): RankedCount[] {
  const counts = new Map<string, number>();
  for (const answer of answers) counts.set(answer, (counts.get(answer) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * For each structured category with at least one value, how many articles gave each answer. An article with several
 * options counts once in each.
 *
 * @example categoryCharts(categories, values, articles) // [{ title: 'Método', rows: [{ name: 'LSTM', count: 3 }] }]
 */
export function categoryCharts(
  categories: ProjectCategory[],
  values: ProjectArticleCategory[],
  articles: Article[],
): CategoryChart[] {
  return categories
    .filter((category) => STRUCTURED.has(category.type))
    .map((category) => ({
      title: category.name,
      rows: rankedAnswers(articles.flatMap((article) => answersOf(values, article, category))),
    }))
    .filter((chart) => chart.rows.length > 0);
}
