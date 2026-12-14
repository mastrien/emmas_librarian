import React from 'react';
import type { Highlight } from '../../../src/types';
import { Empty } from '../components';
import { highlightPage } from '../pdf/highlightPage';

/** Previous page, how far the reading is, next page. */
export const PageBar: React.FC<{ page: number; total: number; onGo: (page: number) => void }> = (props) => (
  <nav className="m-pagebar" aria-label="Páginas do PDF">
    <button aria-label="Página anterior" disabled={props.page <= 1} onClick={() => props.onGo(props.page - 1)}>
      ‹
    </button>
    <progress aria-label="Posição no PDF" value={props.page} max={props.total} />
    <button aria-label="Próxima página" disabled={props.page >= props.total} onClick={() => props.onGo(props.page + 1)}>
      ›
    </button>
  </nav>
);

/** The passages marked in this PDF; tapping one opens its page. */
export const MarksSheet: React.FC<{ highlights: Highlight[]; onGo: (page: number) => void; onClose: () => void }> = ({
  highlights,
  onGo,
  onClose,
}) => (
  <div className="m-sheet">
    <div className="m-sheet__body m-sheet__body--list" role="dialog" aria-label="Marcações deste PDF">
      <h2>Marcações deste PDF</h2>
      {highlights.length === 0 ? (
        <Empty>Nada marcado. Selecione um trecho da página para marcar.</Empty>
      ) : (
        <ul className="m-list">
          {highlights.map((highlight) => {
            const page = highlightPage(highlight.position_data);
            return (
              <li key={highlight.id}>
                <button className="m-row m-row--button" onClick={() => page && onGo(page)}>
                  {highlight.content_text}
                  {page && <span className="m-row__detail">p. {page}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button className="m-button" onClick={onClose}>
        Fechar
      </button>
    </div>
  </div>
);
