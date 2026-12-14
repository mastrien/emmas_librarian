import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Annotation, Highlight } from '../../../src/types';
import { Empty } from '../components';
import { Markdown } from '../Markdown';
import { highlightPage } from '../pdf/highlightPage';

/** How many marks the article shows before "Ver todas". */
const PREVIEW = 2;

const HighlightItem: React.FC<{ articleId: number; highlight: Highlight }> = ({ articleId, highlight }) => {
  const page = highlightPage(highlight.position_data);
  return (
    <li className="m-highlight" style={{ borderLeftColor: highlight.color }}>
      {highlight.content_text && <p className="m-prose">{highlight.content_text}</p>}
      {highlight.comment && <Markdown className="m-highlight__note" text={highlight.comment} />}
      {page && (
        <Link
          className="m-highlight__page"
          aria-label={`Página ${page}`}
          to={`/articles/${articleId}/pdf?page=${page}`}
        >
          p. {page}
        </Link>
      )}
    </li>
  );
};

const NoteItem: React.FC<{ note: Annotation }> = ({ note }) => (
  <li className="m-highlight">
    <Markdown className="m-highlight__note" text={note.content_markdown} />
  </li>
);

interface ArticleMarksProps {
  articleId: number;
  highlights: Highlight[];
  annotations: Annotation[];
}

/**
 * What was marked and noted in an article. Notes linked to a highlight are shown with it; the rest are loose.
 *
 * @example <ArticleMarks articleId={5} highlights={highlights} annotations={annotations} />
 */
export const ArticleMarks: React.FC<ArticleMarksProps> = ({ articleId, highlights, annotations }) => {
  const [all, setAll] = useState(false);
  const linked = new Set(highlights.map((highlight) => highlight.annotation_id));
  const items = [
    ...highlights.map((highlight) => <HighlightItem key={highlight.id} articleId={articleId} highlight={highlight} />),
    ...annotations.filter((note) => !linked.has(note.id)).map((note) => <NoteItem key={`n${note.id}`} note={note} />),
  ];
  return (
    <section className="m-card">
      <div className="m-card__head">
        <h2 className="m-card__label">Marcações ({items.length})</h2>
        {items.length > PREVIEW && (
          <button className="m-textbutton" onClick={() => setAll(!all)}>
            {all ? 'Ver menos' : 'Ver todas'}
          </button>
        )}
      </div>
      {items.length === 0 && <Empty>Nada marcado neste artigo.</Empty>}
      <ul className="m-list m-list--plain">{all ? items : items.slice(0, PREVIEW)}</ul>
    </section>
  );
};
