import * as pdfjs from 'pdfjs-dist';
import 'pdfjs-dist/web/pdf_viewer.css';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

/** An open PDF as the viewer needs it; the screens never touch pdf.js directly. */
export interface PdfPages {
  pageCount: number;
  /** Height divided by width of the first page, to reserve room for pages not drawn yet. */
  pageRatio: number;
  /** Draws page `pageNumber` (from 1) on the canvas, `cssWidth` CSS pixels wide. */
  renderPage(pageNumber: number, canvas: HTMLCanvasElement, cssWidth: number): Promise<void>;
  /** Puts the page's text over it as selectable, invisible text, so a passage can be marked. Absent: no marking. */
  renderTextLayer?(pageNumber: number, container: HTMLElement, cssWidth: number): Promise<void>;
  close(): void;
}

export type PdfOpener = (bytes: Uint8Array) => Promise<PdfPages>;

const MAX_CANVAS_WIDTH = 2000;

/**
 * Canvas pixels per CSS pixel. Phones have dense screens but little memory: sharp enough to read, never more than
 * 2x, and never a canvas wider than 2000 px (a zoomed page would otherwise take tens of megabytes).
 *
 * @example renderRatio(1200, 3) // 1.67
 */
export const renderRatio = (cssWidth: number, deviceRatio: number = globalThis.devicePixelRatio || 1): number =>
  Math.min(deviceRatio, 2, MAX_CANVAS_WIDTH / cssWidth);

/**
 * Opens a PDF with pdf.js, read-only (the wrapper this project owns around the library).
 *
 * Usage:
 *   const pdf = await openPdf(bytes);
 *   await pdf.renderPage(1, canvas, 360);
 */
export const openPdf: PdfOpener = async (bytes) => {
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  // pdf.js takes ownership of the buffer it is given; the reader may hand the same bytes out again.
  const document = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const first = (await document.getPage(1)).getViewport({ scale: 1 });
  return {
    pageCount: document.numPages,
    pageRatio: first.height / first.width,
    async renderPage(pageNumber, canvas, cssWidth) {
      const page = await document.getPage(pageNumber);
      const scale = (cssWidth / page.getViewport({ scale: 1 }).width) * renderRatio(cssWidth);
      const viewport = page.getViewport({ scale });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
    },
    async renderTextLayer(pageNumber, container, cssWidth) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: cssWidth / page.getViewport({ scale: 1 }).width });
      container.replaceChildren();
      container.style.setProperty('--scale-factor', String(viewport.scale));
      await new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container, viewport }).render();
    },
    close: () => void document.destroy(),
  };
};
