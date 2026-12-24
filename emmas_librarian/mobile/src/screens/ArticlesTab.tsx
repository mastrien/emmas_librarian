import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Article } from '../../../src/types';
import { Await, Empty } from '../components';
import { useReader, useWorkspace } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';

const STATUS_LABELS: Record<string, string> = { new: 'Novo', read: 'Lido', archived: 'Arquivado' };

/** Text as the filters compare it: no case, no accents. */
export const plainText = (value: string): string => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * The articles whose title or authors contain the text, ignoring case and accents.
 *
 * @example matchingArticles(articles, 'revisao') // also finds "Revisão sistemática"
 */
export function matchingArticles(articles: Article[], text: string): Article[] {
  const wanted = plainText(text.trim());
  if (!wanted) return articles;
  return articles.filter((article) => plainText(`${article.title} ${article.authors ?? ''}`).includes(wanted));
}

const ArticleRow: React.FC<{ article: Article; offline: boolean }> = ({ article, offline }) => (
  <li>
    <Link to={`/articles/${article.id}`} className="m-row">
      <span className="m-row__title">{article.title}</span>
      <span className="m-row__detail">
        {[article.authors, article.year].filter(Boolean).join(' · ')}
        <span className={`m-badge m-badge--${article.status}`}>{STATUS_LABELS[article.status] ?? article.status}</span>
        {offline && <span className="m-badge m-badge--offline">PDF no celular</span>}
      </span>
    </Link>
  </li>
);

/**
 * The articles of a project, with a filter by title or author, telling those whose PDF can be read with no computer.
 *
 * @example <ArticlesTab projectId={3} />
 */
export const ArticlesTab: React.FC<{ projectId: number }> = ({ projectId }) => {
  const reader = useReader();
  const [filter, setFilter] = useState('');
  // A download or a sync can end with the list open.
  const changes = useWorkspace().workspace?.changeCount();
  const loaded = useLoaded(
    useCallback(
      () => Promise.all([reader.listArticles(projectId), reader.offlineArticleIds(projectId)]),
      [reader, projectId],
    ),
    changes,
  );
  return (
    <Await loaded={loaded}>
      {([all, offline]) => {
        const shown = matchingArticles(all, filter);
        return (
          <>
            <input
              className="m-input"
              type="search"
              placeholder="Filtrar por título ou autor"
              aria-label="Filtrar artigos"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
            {shown.length === 0 ? (
              <Empty>{all.length === 0 ? 'Nenhum artigo neste projeto.' : 'Nenhum artigo com esse texto.'}</Empty>
            ) : (
              <ul className="m-list">
                {shown.map((article) => (
                  <ArticleRow key={article.id} article={article} offline={offline.has(article.id)} />
                ))}
              </ul>
            )}
          </>
        );
      }}
    </Await>
  );
};
