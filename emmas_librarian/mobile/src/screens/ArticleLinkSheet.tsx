import React, { useCallback } from 'react';
import type { Article } from '../../../src/types';
import { Await, Empty } from '../components';
import { useReader } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';

interface ArticleLinkSheetProps {
  projectId: number;
  onPick: (article: Article) => void;
  onClose: () => void;
}

/**
 * The project's articles as a sheet over the diary: tapping one puts its link in the page.
 *
 * @example <ArticleLinkSheet projectId={3} onPick={insert} onClose={close} />
 */
export const ArticleLinkSheet: React.FC<ArticleLinkSheetProps> = ({ projectId, onPick, onClose }) => {
  const reader = useReader();
  const articles = useLoaded(useCallback(() => reader.listArticles(projectId), [reader, projectId]));
  return (
    <div className="m-sheet">
      <div className="m-sheet__body m-sheet__body--list" role="dialog" aria-label="Inserir link de artigo">
        <h2>Inserir link de artigo</h2>
        <Await loaded={articles}>
          {(list) =>
            list.length === 0 ? (
              <Empty>Nenhum artigo neste projeto.</Empty>
            ) : (
              <ul className="m-list">
                {list.map((article) => (
                  <li key={article.id}>
                    <button className="m-row m-row--button" onClick={() => onPick(article)}>
                      {article.title}
                    </button>
                  </li>
                ))}
              </ul>
            )
          }
        </Await>
        <button className="m-button" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  );
};
