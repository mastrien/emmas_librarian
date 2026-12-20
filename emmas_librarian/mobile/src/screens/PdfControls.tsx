import React from 'react';
import type { Highlight } from '../../../src/types';
import { Empty } from '../components';
import { highlightPage } from '../pdf/highlightPage';
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP, type ReadingMode } from './pdfView';

/** Previous page, how far the reading is, next page. */
export const PageBar: React.FC<{ page: number; total: number; onGo: (page: number) => void }> = (props) => (
  <nav className="m-pagebar" aria-label="Páginas do PDF">
    <button aria-label="Página anterior" disabled={props.page <= 1} onClick={() => props.onGo(props.page - 1)}>
      ‹
    </button>
    <progress
      aria-label="Posição no PDF"
      aria-valuetext={`Página ${props.page} de ${props.total}`}
      value={props.page}
      max={props.total}
    />
    <button aria-label="Próxima página" disabled={props.page >= props.total} onClick={() => props.onGo(props.page + 1)}>
      ›
    </button>
  </nav>
);

interface ViewBarProps {
  zoom: number;
  onZoom: (zoom: number) => void;
  mode: ReadingMode;
  onMode: (mode: ReadingMode) => void;
}

const ZoomButtons: React.FC<Pick<ViewBarProps, 'zoom' | 'onZoom'>> = ({ zoom, onZoom }) => (
  <div className="m-viewbar__zoom" role="group" aria-label="Zoom">
    <button aria-label="Diminuir zoom" disabled={zoom <= MIN_ZOOM} onClick={() => onZoom(zoom - ZOOM_STEP)}>
      −
    </button>
    <button
      aria-label={`Zoom em ${Math.round(zoom * 100)}%, tocar para voltar a 100%`}
      onClick={() => onZoom(MIN_ZOOM)}
    >
      {Math.round(zoom * 100)}%
    </button>
    <button aria-label="Aumentar zoom" disabled={zoom >= MAX_ZOOM} onClick={() => onZoom(zoom + ZOOM_STEP)}>
      +
    </button>
  </div>
);

/** How the PDF is shown: its zoom, and one page at a time or scrolling. */
export const ViewBar: React.FC<ViewBarProps> = ({ zoom, onZoom, mode, onMode }) => (
  <div className="m-viewbar">
    <ZoomButtons zoom={zoom} onZoom={onZoom} />
    <div className="m-viewbar__mode" role="group" aria-label="Modo de leitura">
      <button aria-pressed={mode === 'page'} onClick={() => onMode('page')}>
        Página
      </button>
      <button aria-pressed={mode === 'scroll'} onClick={() => onMode('scroll')}>
        Rolagem
      </button>
    </div>
  </div>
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
