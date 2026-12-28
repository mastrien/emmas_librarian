import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseAdapter } from '../DatabaseAdapter';
import type { ArticleCategory } from '../../../src/types';
import type { CategoryKind } from '../../../src/utils/categoryTemplates';

let db: DatabaseAdapter;
let projectId: number;
let articleId: number;
let categoryId: number;

const OPTIONS = [{ name: 'Survey' }, { name: 'Estudo de caso' }];

beforeEach(() => {
  db = new DatabaseAdapter(':memory:');
  projectId = db.createProject('Tese').id;
  articleId = db.saveArticle(projectId, { title: 'Chuva no Vale' });
  categoryId = db.createProjectCategory(projectId, 'Método', 'text');
});

afterEach(() => db.close());

function becomes(type: CategoryKind): void {
  db.updateProjectCategory(categoryId, 'Método', type, type === 'text' ? undefined : OPTIONS);
}

const values = (answers: ArticleCategory[]) => answers.map((answer) => answer.value);

/** The reader asks by article; the matrix, the charts and the export ask by project. Both must agree. */
function shown(): (string | undefined)[] {
  const byArticle = values(db.getArticleCategories(articleId));
  expect(values(db.getAllProjectArticleCategories(projectId))).toEqual(byArticle);
  return byArticle;
}

describe('a category that has both a text and options for an article', () => {
  it.each(['enum', 'multiselect'] as const)('shows the option chosen after a text became %s', (type) => {
    db.setArticleCategory(articleId, categoryId, 'questionário');
    becomes(type);

    db.setArticleCategory(articleId, categoryId, 'Survey');

    expect(shown()).toEqual(['Survey']);
  });

  it('keeps showing the old text until the list is answered', () => {
    db.setArticleCategory(articleId, categoryId, 'questionário');

    becomes('multiselect');

    expect(shown()).toEqual(['questionário']);
  });

  it('shows the text written after a list became text', () => {
    becomes('multiselect');
    db.setArticleCategory(articleId, categoryId, 'Survey, Estudo de caso');
    becomes('text');
    expect(shown()).toEqual(['Survey, Estudo de caso']);

    db.setArticleCategory(articleId, categoryId, 'questionário');

    expect(shown()).toEqual(['questionário']);
  });

  it('shows nothing after a list that also has an old text is cleared', () => {
    db.setArticleCategory(articleId, categoryId, 'questionário');
    becomes('multiselect');
    db.setArticleCategory(articleId, categoryId, 'Survey');

    db.setArticleCategory(articleId, categoryId, '');

    expect(shown()).toEqual([]);
  });

  it('shows nothing after a text that also has old options is cleared', () => {
    becomes('enum');
    db.setArticleCategory(articleId, categoryId, 'Survey');
    becomes('text');

    db.setArticleCategory(articleId, categoryId, null);

    expect(shown()).toEqual([]);
  });

  it('keeps the old text when the value sent is none of the options', () => {
    db.setArticleCategory(articleId, categoryId, 'questionário');
    becomes('enum');

    db.setArticleCategory(articleId, categoryId, 'Entrevista');

    expect(shown()).toEqual(['questionário']);
  });

  it('does not mix the answers of two articles', () => {
    const otherId = db.saveArticle(projectId, { title: 'Seca no Sertão' });
    db.setArticleCategory(articleId, categoryId, 'questionário');
    db.setArticleCategory(otherId, categoryId, 'entrevistas');
    becomes('enum');

    db.setArticleCategory(articleId, categoryId, 'Survey');

    const all = db.getAllProjectArticleCategories(projectId).map((a) => [a.article_id, a.value]);
    expect(all).toHaveLength(2);
    expect(new Map(all as [number, string][])).toEqual(
      new Map([
        [articleId, 'Survey'],
        [otherId, 'entrevistas'],
      ]),
    );
  });
});
