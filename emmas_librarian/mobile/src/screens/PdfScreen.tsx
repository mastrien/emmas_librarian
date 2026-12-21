import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type { Highlight } from '../../../src/types';
import { Await, Empty, ScreenHeader } from '../components';
import type { HighlightColor } from '../pdf/highlightColors';
import { scaledPosition } from '../pdf/highlightGeometry';
import { openPdf, type PdfOpener, type PdfPages } from '../pdf/pdfDocument';
import { readPageSelection, type PageSelection } from '../pdf/selection';
import { useReader } from '../session/SessionContext';
import { useLoaded } from '../useLoaded';
import { HighlightBar } from './HighlightBar';
import { MarksSheet, PageBar, ViewBar } from './PdfControls';
import { afterSheetsClose, sheetsOpen } from '../sheetBehavior';
import { useReadingMode, useZoom, type ReadingMode } from './pdfView';
import { ScrollView, SinglePage } from './PdfViews';

const screenWidth = () => Math.min(globalThis.innerWidth || 360, 900) - 16;

/** Follows what is selected on the page, so the bar to mark it can show up. */
function useSelection(read: () => PageSelection | null, enabled: boolean): [PageSelection | null, () => void] {
  const [selection, setSelection] = useState<PageSelection | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const update = () => {
      // Typing a note moves the browser's selection into the field; what was picked on the page still counts.
      if (document.activeElement?.closest('.m-highlightbar')) return;
      setSelection(read());
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, [read, enabled]);
  return [selection, () => setSelection(null)];
}

interface PdfBodyProps {
  pages: PdfPages;
  articleId: number;
  page: number;
  highlights: Highlight[];
  readSelection: () => PageSelection | null;
  onMarked: () => void;
  mode: ReadingMode;
  view: ReturnType<typeof useZoom>;
  onSee: (page: number) => void;
}

const PdfBody: React.FC<PdfBodyProps> = (props) => {
  const { pages, articleId, page, highlights, readSelection, onMarked, mode, view, onSee } = props;
  const reader = useReader();
  const View = mode === 'scroll' ? ScrollView : SinglePage;
  const canMark = Boolean(pages.renderTextLayer && reader.writer?.addHighlight);
  const [selection, clear] = useSelection(readSelection, canMark);
  const mark = async (color: HighlightColor, note: string) => {
    if (!selection) return;
    const positionData = scaledPosition(selection.rects, selection.page, selection.pageNumber);
    await reader.writer?.addHighlight?.(articleId, { color, positionData, contentText: selection.text, comment: note });
    window.getSelection()?.removeAllRanges();
    clear();
    onMarked();
  };
  return (
    <>
      <div className="m-pdf-viewport" {...view.pinch}>
        <div style={view.preview === 1 ? undefined : { transform: `scale(${view.preview})`, transformOrigin: 'top' }}>
          <View
            pdf={pages}
            page={page}
            width={Math.round(screenWidth() * view.zoom)}
            highlights={highlights}
            onSee={onSee}
          />
        </div>
      </div>
      {selection && <HighlightBar onMark={mark} onCancel={clear} />}
    </>
  );
};

/** The page on screen, kept in the address (`?page=N`, where the marks of an article link to). */
function usePageInAddress(total: number, mode: ReadingMode) {
  const [search, setSearch] = useSearchParams();
  const page = Math.min(Math.max(Number(search.get('page')) || 1, 1), Math.max(total, 1));
  // While a sheet is open its history entry is the top one: a scroll writing the page would overwrite it.
  const see = useCallback(
    (next: number) => {
      if (!sheetsOpen()) setSearch({ page: String(next) }, { replace: true });
    },
    [setSearch],
  );
  const go = (next: number) => {
    see(next);
    if (mode === 'scroll') document.querySelector(`[data-slot="${next}"]`)?.scrollIntoView?.();
    else window.scrollTo?.(0, 0);
  };
  return { page, go, see };
}

const MarksButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button className="m-menubutton" aria-label="Marcações deste PDF" onClick={onClick}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 11 6 6M4 20l4-1 11-11-3-3L5 16zM13 20h7" />
    </svg>
  </button>
);

interface ReaderProps {
  open: PdfOpener;
  readSelection: () => PageSelection | null;
}

const PdfReader: React.FC<ReaderProps & { articleId: number }> = ({ articleId, open, readSelection }) => {
  const reader = useReader();
  const load = useCallback(async () => {
    const bytes = await reader.readPdf(articleId);
    return bytes ? open(bytes) : null;
  }, [reader, articleId, open]);
  const pdf = useLoaded(load);
  const marks = useLoaded(useCallback(() => reader.listHighlights(articleId), [reader, articleId]));
  const article = useLoaded(useCallback(() => reader.getArticle(articleId), [reader, articleId]));
  const opened = pdf.state === 'ready' ? pdf.value : null;
  useEffect(() => () => opened?.close(), [opened]);
  const total = opened?.pageCount ?? 0;
  const [mode, setMode] = useReadingMode();
  const view = useZoom();
  const { page, go, see } = usePageInAddress(total, mode);
  const [listing, setListing] = useState(false);
  const highlights = marks.state === 'ready' ? marks.value : [];
  const name = article.state === 'ready' ? (article.value?.title ?? 'PDF') : 'PDF';
  return (
    <main className="m-screen m-screen--pdf">
      <ScreenHeader
        title={total > 0 ? `${name.length > 24 ? `${name.slice(0, 24)}…` : name} · p. ${page} de ${total}` : name}
        back={`/articles/${articleId}`}
        centered
        action={<MarksButton onClick={() => setListing(true)} />}
      />
      <Await loaded={pdf}>
        {(pages) =>
          !pages ? (
            <Empty>Este artigo não tem PDF disponível aqui.</Empty>
          ) : (
            <PdfBody
              pages={pages}
              articleId={articleId}
              page={page}
              highlights={highlights}
              readSelection={readSelection}
              onMarked={marks.state === 'ready' ? marks.reload : () => undefined}
              mode={mode}
              view={view}
              onSee={see}
            />
          )
        }
      </Await>
      {total > 0 && (
        <footer className="m-pdf-footer">
          <ViewBar zoom={view.zoom} onZoom={view.setZoom} mode={mode} onMode={setMode} />
          <PageBar page={page} total={total} onGo={go} />
        </footer>
      )}
      {listing && (
        <MarksSheet
          highlights={highlights}
          onGo={(next) => {
            afterSheetsClose(() => go(next));
            setListing(false);
          }}
          onClose={() => setListing(false)}
        />
      )}
    </main>
  );
};

/**
 * PDF of an article, one page at a time or scrolling, with zoom. Where the library can be written, selecting text offers to mark it; marks
 * already made are drawn over the page and listed behind the pen at the top.
 *
 * @example <Route path="/articles/:articleId/pdf" element={<PdfScreen />} />
 */
export const PdfScreen: React.FC<{ open?: PdfOpener; readSelection?: () => PageSelection | null }> = ({
  open = openPdf,
  readSelection = () => readPageSelection(window.getSelection()),
}) => {
  const articleId = Number(useParams().articleId);
  return <PdfReader key={articleId} articleId={articleId} open={open} readSelection={readSelection} />;
};
