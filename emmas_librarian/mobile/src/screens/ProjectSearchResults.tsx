import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { Article } from '../../../src/types';
import { Await, Empty } from '../components';
import { useReader } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';
import { matchingArticles, plainText } from './ArticlesTab';
import { ProjectCard, type ProjectRow } from './ProjectCard';

interface Found {
  project: ProjectRow;
  article: Article;
}

const ArticleHits: React.FC<{ hits: Found[] }> = ({ hits }) => (
  <ul className="m-list">
    {hits.map(({ project, article }) => (
      <li key={article.id}>
        <Link to={`/articles/${article.id}`} className="m-row">
          <span className="m-row__title">{article.title}</span>
          <span className="m-row__detail">{project.name}</span>
        </Link>
      </li>
    ))}
  </ul>
);

/**
 * What the search of Projetos finds: projects by name, and articles of any project by title or author.
 *
 * @example <ProjectSearchResults projects={projects} query="ansiedade" />
 */
export const ProjectSearchResults: React.FC<{ projects: ProjectRow[]; query: string }> = ({ projects, query }) => {
  const reader = useReader();
  const articles = useLoaded(
    useCallback(
      () =>
        Promise.all(
          projects.map(async (project) =>
            (await reader.listArticles(project.id)).map((article) => ({ project, article })),
          ),
        ).then((groups) => groups.flat()),
      [reader, projects],
    ),
  );
  const named = projects.filter((project) => plainText(project.name).includes(plainText(query.trim())));
  return (
    <Await loaded={articles}>
      {(all) => {
        const matched = new Set(
          matchingArticles(
            all.map((found) => found.article),
            query,
          ),
        );
        const hits = all.filter((found) => matched.has(found.article));
        if (named.length + hits.length === 0) return <Empty>Nada com esse texto.</Empty>;
        return (
          <>
            {named.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
            {hits.length > 0 && <ArticleHits hits={hits} />}
          </>
        );
      }}
    </Await>
  );
};
