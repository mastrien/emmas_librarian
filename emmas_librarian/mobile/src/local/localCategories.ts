import type { ArticleCategory, CategoryOption, ProjectCategory } from '../../../src/types';
import type { LocalLibrary } from './LocalLibrary';
import type { LocalRow } from './libraryState';
import { childrenOf, rowById, typed } from './localRows';

/** The dragged order; the ones never dragged follow, as they were made (like `getProjectCategories` on the computer). */
function byPosition(a: LocalRow, b: LocalRow): number {
  const place = (row: LocalRow) => (typeof row.position === 'number' ? row.position : Infinity);
  return place(a) === place(b) ? a.id - b.id : place(a) - place(b);
}

function optionsOf(library: LocalLibrary, categoryUuid: string): CategoryOption[] {
  return childrenOf(library, 'project_category_options', 'category_id', categoryUuid)
    .sort((a, b) => a.id - b.id)
    .map((row) => ({ id: row.id, name: String(row.name) }));
}

/**
 * The categories of a project with their options, in the order the computer shows them.
 *
 * @example categoriesOf(library, 1) // [{ id: 2, name: 'Método', type: 'enum', parsedOptions: [{ id: 1, name: 'Survey' }] }]
 */
export function categoriesOf(library: LocalLibrary, projectId: number): ProjectCategory[] {
  const project = rowById(library, 'projects', projectId);
  return childrenOf(library, 'project_categories', 'project_id', project.uuid)
    .sort(byPosition)
    .map((row) => ({
      ...typed<ProjectCategory>(library, 'project_categories', row),
      parsedOptions: optionsOf(library, row.uuid),
    }));
}

/** The chosen options that this phone knows; one removed on the computer is left out. */
function chosenOptions(library: LocalLibrary, answer: LocalRow): LocalRow[] {
  const uuids = String(answer.option_ids ?? '')
    .split(',')
    .filter(Boolean);
  return uuids.flatMap((uuid) => library.find('project_category_options', uuid) ?? []).sort((a, b) => a.id - b.id);
}

/**
 * Changing a category's type on the computer keeps what the article had under the old one. The options win while the
 * category is a list; otherwise they only show until it is answered again (#269 review).
 */
function showsOptions(category: LocalRow, answer: LocalRow): boolean {
  return category.type === 'enum' || category.type === 'multiselect' || (answer.value ?? null) === null;
}

function toArticleCategory(library: LocalLibrary, answer: LocalRow): ArticleCategory[] {
  const category = library.find('project_categories', String(answer.category_id));
  if (!category) return [];
  const known = { category_id: category.id, name: String(category.name), type: String(category.type) };
  const chosen = chosenOptions(library, answer);
  if (chosen.length > 0 && showsOptions(category, answer)) {
    const names = chosen.map((option) => String(option.name));
    return [{ ...known, value: names.join(', '), option_ids: chosen.map((option) => option.id), option_names: names }];
  }
  return answer.value === null || answer.value === undefined ? [] : [{ ...known, value: String(answer.value) }];
}

/**
 * What an article has in each category; one with nothing is left out.
 *
 * @example answersOf(library, 7) // [{ category_id: 2, name: 'Método', value: 'Survey', option_ids: [1], … }]
 */
export function answersOf(library: LocalLibrary, articleId: number): ArticleCategory[] {
  const article = rowById(library, 'articles', articleId);
  return childrenOf(library, 'sync_category_answers', 'article_id', article.uuid).flatMap((answer) =>
    toArticleCategory(library, answer),
  );
}
