import type { Article, ProjectCategory } from '../../../../types';
import { matrixCell } from '../categoriesTab/categoryMatrix';
import type { ProjectArticleCategory } from '../categoriesTab/categoryCells';
import type { RankedCount } from './overviewNumbers';

export interface CategoryChart {
  /** Names the chart in the choice of what to export; two categories may share a title. */
  key: string;
  title: string;
  rows: RankedCount[];
}

// Only the closed answers are counted: free text would make one bar per article (Arca 201).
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
    .map((category) => ({
      key: `category-${category.id}`,
      title: category.name,
      rows: rankedAnswers(articles.flatMap((article) => answersOf(values, article, category))),
    }))
    .filter((chart) => chart.rows.length > 0);
}
