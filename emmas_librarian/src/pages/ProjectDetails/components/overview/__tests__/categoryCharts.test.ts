import { describe, expect, it } from 'vitest';
import type { Article, ProjectCategory } from '../../../../../types';
import type { ProjectArticleCategory } from '../../categoriesTab/categoryCells';
import { categoryCharts } from '../categoryCharts';

const articles = [1, 2, 3].map((id) => ({ id, title: `A${id}`, status: 'new' }) as Article);
const category = (id: number, type: string, name: string): ProjectCategory => ({ id, project_id: 1, type, name });
const value = (article_id: number, category_id: number, text: string): ProjectArticleCategory =>
  ({ article_id, category_id, value: text }) as ProjectArticleCategory;

describe('categoryCharts', () => {
  it('counts each option, once per article that chose it, the most chosen first', () => {
    const values = [value(1, 1, 'LSTM, RF'), value(2, 1, 'RF'), value(3, 2, 'true'), value(1, 2, 'false')];

    const charts = categoryCharts(
      [category(1, 'multiselect', 'Método'), category(2, 'boolean', 'Usa ERA5')],
      values,
      articles,
    );

    expect(charts).toEqual([
      {
        key: 'category-1',
        title: 'Método',
        rows: [
          { name: 'RF', count: 2 },
          { name: 'LSTM', count: 1 },
        ],
      },
      {
        key: 'category-2',
        title: 'Usa ERA5',
        rows: [
          { name: 'Não', count: 1 },
          { name: 'Sim', count: 1 },
        ],
      },
    ]);
  });

  it('leaves out free text, categories nobody filled and values of articles not listed', () => {
    const values = [value(1, 1, 'uma observação'), value(99, 2, 'Brasil')];

    const charts = categoryCharts([category(1, 'text', 'Notas'), category(2, 'enum', 'País')], values, articles);

    expect(charts).toEqual([]);
  });
});
