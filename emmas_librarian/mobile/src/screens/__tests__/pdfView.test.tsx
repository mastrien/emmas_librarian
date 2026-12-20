import { screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderRatio, type PdfPages } from '../../pdf/pdfDocument';
import { clampZoom } from '../pdfView';
import { anArticle, FakeProjectReader } from './fakes/FakeProjectReader';
import { renderLibrary } from './fakes/renderLibrary';

/** Draws nothing; remembers which pages were asked for. */
class FakePdf implements PdfPages {
  pageRatio = 1.4;
  pageCount = 8;
  drawn: number[] = [];
  async renderPage(pageNumber: number): Promise<void> {
    this.drawn.push(pageNumber);
  }
  close(): void {}
}

let reader: FakeProjectReader;
let pdf: FakePdf;

beforeEach(() => {
  window.localStorage.clear();
  reader = new FakeProjectReader();
  reader.articles.push(anArticle({ id: 5, title: 'A', local_file_path: '/a.pdf' }));
  reader.pdfs.set(5, new Uint8Array([1]));
  pdf = new FakePdf();
});

const open = async (at = '/articles/5/pdf') => {
  const view = renderLibrary(reader, at, { openPdf: async () => pdf });
  await screen.findAllByLabelText(/^Página \d+$/);
  return view;
};

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const widthOfPage = () => parseFloat(screen.getAllByRole('figure')[0].style.width);
const pagesOnScreen = () => screen.getAllByRole('figure').map((figure) => figure.getAttribute('aria-label'));

/** Two fingers `from` px apart that move to `to` px apart. */
function pinch(from: number, to: number): void {
  const area = screen.getByRole('figure').closest('.m-pdf-viewport')!;
  const fingers = (gap: number) => ({
    touches: [
      { clientX: 0, clientY: 0 },
      { clientX: gap, clientY: 0 },
    ],
  });
  fireEvent.touchStart(area, fingers(from));
  fireEvent.touchMove(area, fingers(to));
  fireEvent.touchEnd(area, { touches: [] });
}

describe('zoom', () => {
  it('draws the page larger with the buttons, and goes back to its size', async () => {
    await open();
    const fitted = widthOfPage();

    click('Aumentar zoom');
    click('Aumentar zoom');

    expect(widthOfPage()).toBeCloseTo(fitted * 1.5, -0.5);
    click(/^Zoom em \d+%, tocar para voltar a 100%$/);
    expect(widthOfPage()).toBe(fitted);
    expect(screen.getByRole('button', { name: 'Diminuir zoom' })).toBeDisabled();
  });

  it('tells the reading position in words, so a screen reader does not say only a percentage', async () => {
    await open();

    expect(screen.getByRole('progressbar', { name: 'Posição no PDF' })).toHaveAttribute(
      'aria-valuetext',
      'Página 1 de 8',
    );
  });

  it('follows two fingers, within the limits', async () => {
    await open();
    const fitted = widthOfPage();

    pinch(100, 200);
    expect(widthOfPage()).toBeCloseTo(fitted * 2, -0.5);

    pinch(100, 900);
    expect(screen.getByRole('button', { name: 'Zoom em 300%, tocar para voltar a 100%' })).toHaveTextContent('300%');
    expect(screen.getByRole('button', { name: 'Aumentar zoom' })).toBeDisabled();
  });

  it('keeps the canvas within what a phone holds', () => {
    expect(renderRatio(400, 3)).toBe(2);
    expect(renderRatio(1600, 3)).toBe(1.25);
    expect(clampZoom(0.2)).toBe(1);
  });
});

describe('scrolling mode', () => {
  it('lays the pages one under the other, drawing only those around the one being read', async () => {
    await open('/articles/5/pdf?page=5');

    click('Rolagem');

    await waitFor(() => expect(pagesOnScreen()).toEqual([3, 4, 5, 6, 7].map((n) => `Página ${n}`)));
    expect(document.querySelectorAll('[data-slot]')).toHaveLength(8);
    expect(pdf.drawn).not.toContain(1);
  });

  it('is remembered the next time a PDF is opened', async () => {
    const first = await open();
    click('Rolagem');
    first.unmount();

    await open();

    expect(screen.getByRole('button', { name: 'Rolagem' })).toHaveAttribute('aria-pressed', 'true');
    expect(pagesOnScreen().length).toBeGreaterThan(1);
  });

  it('counts the page that scrolling brought to the screen', async () => {
    await open();
    click('Rolagem');
    // jsdom lays nothing out: say where each page is, as if page 3 had reached the middle of the screen.
    document.querySelectorAll<HTMLElement>('[data-slot]').forEach((slot) => {
      const top = (Number(slot.dataset.slot) - 3) * 1000;
      slot.getBoundingClientRect = () => ({ top }) as DOMRect;
    });

    fireEvent.scroll(window);

    expect(await screen.findByRole('heading', { name: 'A · p. 3 de 8' })).toBeInTheDocument();
  });

  it('goes back to one page, the one being read', async () => {
    await open('/articles/5/pdf?page=4');
    click('Rolagem');

    click('Página');

    expect(pagesOnScreen()).toEqual(['Página 4']);
  });
});
