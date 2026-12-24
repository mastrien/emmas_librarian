import React, { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import type { Annotation, Article, ArticleCategory, Highlight, ProjectCategory } from '../../../src/types';
import { Await, Empty, ScreenHeader } from '../components';
import type { ProjectReader } from '../reader/ProjectReader';
import { useReader, useWorkspace } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';
import { ArticleMarks } from './ArticleMarks';
import { ArticleMenu } from './ArticleMenu';
import { CategoryField, valueFor } from './CategoryFields';
import { PdfAction } from './PdfAction';
import { useArticlePdf, type ArticlePdf } from './useArticlePdf';

interface ArticleView {
  article: Article;
  categories: ProjectCategory[];
  values: ArticleCategory[];
  highlights: Highlight[];
  annotations: Annotation[];
}

async function loadArticleView(reader: ProjectReader, articleId: number): Promise<ArticleView | null> {
  const article = await reader.getArticle(articleId);
  if (!article) return null;
  const [categories, values, highlights, annotations] = await Promise.all([
    reader.listCategories(article.project_id),
    reader.listArticleCategories(articleId),
    reader.listHighlights(articleId),
    reader.listAnnotations(articleId),
  ]);
  return { article, categories, values, highlights, annotations };
}

const STATUS_LABELS: Record<string, string> = { new: 'Novo', read: 'Lido', archived: 'Arquivado' };

const megabytes = (bytes: number) => `${(bytes / 1_048_576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;

const Chips: React.FC<{ article: Article; pdf: ArticlePdf }> = ({ article, pdf }) => (
  <p className="m-article__chips">
    <span className="m-chip">{STATUS_LABELS[article.status] ?? article.status}</span>
    {pdf.size !== null && <span className="m-chip m-chip--synced">PDF no celular · {megabytes(pdf.size)}</span>}
  </p>
);

const Heading: React.FC<{ article: Article }> = ({ article }) => (
  <>
    <h2 className="m-article-title">{article.title}</h2>
    <p className="m-row__detail">{[article.authors, article.year, article.journal].filter(Boolean).join(' · ')}</p>
    {article.doi && (
      <a
        className="m-article__doi"
        aria-label={`doi:${article.doi}`}
        href={`https://doi.org/${article.doi}`}
        target="_blank"
        rel="noreferrer noopener"
      >
        {article.doi}
      </a>
    )}
  </>
);

const Categories: React.FC<{ view: ArticleView; reload: () => void }> = ({ view, reload }) => {
  const { writer } = useReader();
  if (view.categories.length === 0) return null;
  return (
    <section className="m-card">
      <h2 className="m-card__label">Categorias</h2>
      {view.categories.map((category) => (
        <CategoryField
          key={category.id}
          category={category}
          current={valueFor(view.values, category)}
          onChange={(value) => writer.setArticleCategory(view.article.id, category.id, value).then(reload)}
        />
      ))}
    </section>
  );
};

const BACK = (projectId: number | undefined) => (projectId ? `/projects/${projectId}` : '/projects');

const ArticlePage: React.FC<{ view: ArticleView; reload: () => void }> = ({ view, reload }) => {
  const { article } = view;
  const pdf = useArticlePdf(article);
  return (
    <>
      <ScreenHeader title="Artigo" back={BACK(article.project_id)} centered action={<ArticleMenu pdf={pdf} />} />
      <div className="m-article">
        <Heading article={article} />
        <Chips article={article} pdf={pdf} />
        <PdfAction article={article} pdf={pdf} />
      </div>
      {article.abstract && (
        <section className="m-card">
          <h2 className="m-card__label">Resumo</h2>
          <p className="m-prose m-prose--read">{article.abstract}</p>
        </section>
      )}
      <Categories view={view} reload={reload} />
      <ArticleMarks articleId={article.id} highlights={view.highlights} annotations={view.annotations} />
    </>
  );
};

/**
 * One article: metadata, the way into its PDF, its abstract, its categories (to be answered here)
 * and what was marked and noted in it.
 *
 * @example <Route path="/articles/:articleId" element={<ArticleScreen />} />
 */
export const ArticleScreen: React.FC = () => {
  const articleId = Number(useParams().articleId);
  const reader = useReader();
  // A sync can end with the article open, and a choice made over old options would undo the computer's.
  const changes = useWorkspace().workspace?.changeCount();
  const view = useLoaded(
    useCallback(() => loadArticleView(reader, articleId), [reader, articleId]),
    changes,
  );
  const reload = view.state === 'ready' ? view.reload : () => undefined;
  const found = view.state === 'ready' ? view.value : null;
  return (
    <main className="m-screen">
      {!found && <ScreenHeader title="Artigo" back="/projects" centered />}
      <Await loaded={view}>
        {(loaded) => (loaded ? <ArticlePage view={loaded} reload={reload} /> : <Empty>Artigo não encontrado.</Empty>)}
      </Await>
    </main>
  );
};
