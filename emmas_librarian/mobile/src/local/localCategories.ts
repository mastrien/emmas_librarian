import type { ArticleCategory, CategoryOption, ProjectCategory } from '../../../src/types';
import type { RowFields } from '../../../core/sync/operations';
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
 * The answer of an article in a category. When both devices answered it for the first time there are two rows until
 * the computer decides: the one made here is what the person wrote, so it is the one to show and to edit.
 *
 * @example answerRow(library, articleUuid, categoryUuid)?.option_ids // 'o1,o2'
 */
export function answerRow(library: LocalLibrary, articleUuid: string, categoryUuid: string): LocalRow | undefined {
  const rows = childrenOf(library, 'sync_category_answers', 'article_id', articleUuid).filter(
    (row) => row.category_id === categoryUuid,
  );
  const madeHere = (row: LocalRow) =>
    library.state.outbox.some(({ operation }) => operation.kind === 'insert' && operation.uuid === row.uuid);
  return rows.find(madeHere) ?? rows[0];
}

const YES_NO: { [value: string]: string } = { true: 'Sim', false: 'Não' };

/**
 * What an answer says, in words, from its row or from the columns a change wrote; null for an empty one.
 *
 * @example answerText(library, categoryUuid, { option_ids: 'o1,o2' }) // 'Survey, Estudo de caso'
 */
export function answerText(library: LocalLibrary, categoryUuid: string, fields: RowFields): string | null {
  const names = String(fields.option_ids ?? '')
    .split(',')
    .filter(Boolean)
    .map((uuid) => String(library.find('project_category_options', uuid)?.name ?? 'opção removida'));
  const type = library.find('project_categories', categoryUuid)?.type;
  const value = fields.value ? String(fields.value) : null;
  const text = value && type === 'boolean' ? (YES_NO[value] ?? value) : value;
  const isList = type === 'enum' || type === 'multiselect';
  return isList ? names.join(', ') || text : text || names.join(', ') || null;
}

/**
 * The columns to write for an answer given on the screen: the text, or the ids of the options joined by commas.
 *
 * @example answerColumns(library, category, '2,1') // { option_ids: 'uuid-1,uuid-2' }
 */
export function answerColumns(library: LocalLibrary, category: LocalRow, value: string | null): RowFields {
  if (category.type !== 'enum' && category.type !== 'multiselect') return { value };
  const ids = (value ?? '').split(',').filter(Boolean).map(Number);
  // In the order the computer sends them, so choosing the same options again is no change.
  const uuids = ids.sort((a, b) => a - b).map((id) => rowById(library, 'project_category_options', id).uuid);
  return { option_ids: uuids.join(',') || null };
}

/**
 * What an article has in each category; one with nothing is left out.
 *
 * @example answersOf(library, 7) // [{ category_id: 2, name: 'Método', value: 'Survey', option_ids: [1], … }]
 */
export function answersOf(library: LocalLibrary, articleId: number): ArticleCategory[] {
  const article = rowById(library, 'articles', articleId);
  return childrenOf(library, 'sync_category_answers', 'article_id', article.uuid)
    .filter((answer) => answerRow(library, article.uuid, String(answer.category_id)) === answer)
    .flatMap((answer) => toArticleCategory(library, answer));
}
