import React, { useEffect, useRef } from 'react';
import type { Highlight } from '../../../src/types';
import type { PdfPages } from '../pdf/pdfDocument';
import { PdfPage } from './PdfPage';

/** Pages drawn on each side of the one being read; the rest only keep their room, to spare the phone's memory. */
const AROUND = 2;

export interface PdfViewProps {
  pdf: PdfPages;
  page: number;
  width: number;
  highlights: Highlight[];
  /** The page that scrolling brought to the middle of the screen. */
  onSee: (page: number) => void;
}

const pageInTheMiddle = (container: HTMLElement): number => {
  const slots = [...container.querySelectorAll<HTMLElement>('[data-slot]')];
  const past = slots.filter((slot) => slot.getBoundingClientRect().top <= window.innerHeight / 2);
  return Number(past.at(-1)?.dataset.slot ?? 1);
};

/** Brings the page into view when the mode opens and when the zoom changes its place. */
function useKeepInView(container: React.RefObject<HTMLDivElement | null>, page: number, width: number): void {
  useEffect(() => {
    if (page > 1 || width) container.current?.querySelector(`[data-slot="${page}"]`)?.scrollIntoView?.();
    // Only when the width changes: following `page` would fight the finger that is scrolling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);
}

/**
 * All the pages one under the other.
 *
 * @example <ScrollView pdf={pdf} page={3} width={360} highlights={[]} onSee={setPage} />
 */
export const ScrollView: React.FC<PdfViewProps> = ({ pdf, page, width, highlights, onSee }) => {
  const container = useRef<HTMLDivElement>(null);
  useKeepInView(container, page, width);
  useEffect(() => {
    const follow = () => container.current && onSee(pageInTheMiddle(container.current));
    window.addEventListener('scroll', follow, { passive: true });
    return () => window.removeEventListener('scroll', follow);
  }, [onSee]);
  return (
    <div ref={container}>
      {Array.from({ length: pdf.pageCount }, (_unused, index) => index + 1).map((number) => (
        <div key={number} className="m-pdf-slot" data-slot={number} style={{ width, height: width * pdf.pageRatio }}>
          {Math.abs(number - page) <= AROUND && (
            <PdfPage key={width} pdf={pdf} pageNumber={number} width={width} highlights={highlights} />
          )}
        </div>
      ))}
    </div>
  );
};

/** One page; the key makes each page and each size a fresh canvas. */
export const SinglePage: React.FC<PdfViewProps> = ({ pdf, page, width, highlights }) => (
  <div className="m-pdf-slot" style={{ width, height: width * pdf.pageRatio }}>
    <PdfPage key={`${page}-${width}`} pdf={pdf} pageNumber={page} width={width} highlights={highlights} />
  </div>
);
