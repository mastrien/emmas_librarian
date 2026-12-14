import React, { useEffect, useRef, useState } from 'react';
import type { Highlight } from '../../../src/types';
import { overlayFill } from '../pdf/highlightColors';
import { rectsOnPage } from '../pdf/highlightGeometry';
import type { PdfPages } from '../pdf/pdfDocument';

/** The marks already made on a page, drawn over it. */
const PageMarks: React.FC<{ highlights: Highlight[]; pageNumber: number; width: number }> = ({
  highlights,
  pageNumber,
  width,
}) => (
  <>
    {highlights.flatMap((highlight) =>
      rectsOnPage(highlight.position_data, pageNumber, width).map((rect, index) => (
        <span
          key={`${highlight.id}-${index}`}
          className="m-pdf-mark"
          data-testid="pdf-mark"
          style={{ ...rect, background: overlayFill(highlight.color) }}
        />
      )),
    )}
  </>
);

interface PageProps {
  pdf: PdfPages;
  pageNumber: number;
  width: number;
  highlights: Highlight[];
}

/**
 * One page of a PDF, with its marks over it and its text selectable. Keyed by page number where it is used, so a
 * page never draws over the canvas of another.
 *
 * @example <PdfPage key={3} pdf={pdf} pageNumber={3} width={360} highlights={[]} />
 */
export const PdfPage: React.FC<PageProps> = ({ pdf, pageNumber, width, highlights }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const textLayer = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (canvas.current) void pdf.renderPage(pageNumber, canvas.current, width).catch(() => setFailed(true));
    if (textLayer.current) void pdf.renderTextLayer?.(pageNumber, textLayer.current, width).catch(() => undefined);
  }, [pdf, pageNumber, width]);
  const height = width * pdf.pageRatio;
  return (
    <figure
      className="m-pdf-page"
      aria-label={`Página ${pageNumber}`}
      data-page-number={pageNumber}
      style={{ width, height }}
    >
      <canvas ref={canvas} style={{ width, height }} />
      <PageMarks highlights={highlights} pageNumber={pageNumber} width={width} />
      {pdf.renderTextLayer && <div ref={textLayer} className="textLayer m-pdf-text" />}
      {failed && <figcaption role="alert">Não foi possível desenhar a página {pageNumber}.</figcaption>}
    </figure>
  );
};
