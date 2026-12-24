import { act, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import type { ProjectCategory } from '../../../../src/types';
import type { PdfPages } from '../../pdf/pdfDocument';
import { categoryText, valueFor } from '../CategoryFields';
import { anArticle, FakeProjectReader } from './fakes/FakeProjectReader';
import { FakeWorkspaceSignal } from './fakes/FakeWorkspaceSignal';
import { renderLibrary } from './fakes/renderLibrary';

const address = () => screen.getByTestId('address').textContent;
const category = (fields: Partial<ProjectCategory> & { id: number; name: string; type: string }): ProjectCategory => ({
  project_id: 1,
  ...fields,
});
const METHOD = category({
  id: 10,
  name: 'Método',
  type: 'enum',
  parsedOptions: [
    { id: 1, name: 'Survey' },
    { id: 2, name: 'Estudo de caso' },
  ],
});
const TAGS = category({ id: 11, name: 'Temas', type: 'multiselect', parsedOptions: METHOD.parsedOptions });
const NOTE = category({ id: 12, name: 'Observação', type: 'text' });

describe('categoryText and valueFor', () => {
  it('shows the chosen options, the text, or a dash', () => {
    expect(categoryText({ category_id: 1, name: 'x', type: 'enum', option_names: ['Survey', 'Outro'] })).toBe(
      'Survey, Outro',
    );
    expect(categoryText({ category_id: 1, name: 'x', type: 'text', value: ' reler ' })).toBe('reler');
    expect(categoryText(undefined)).toBe('—');
    expect(categoryText({ category_id: 1, name: 'x', type: 'boolean', value: 'false' })).toBe('Não');
    expect(categoryText({ category_id: 1, name: 'x', type: 'boolean', value: 'reler' })).toBe('—');
    expect(categoryText({ category_id: 1, name: 'x', type: 'text', value: 'true' })).toBe('true');
  });

  it('prefers the chosen options over an old free-text value of the same category', () => {
    const old = { category_id: 10, name: 'Método', type: 'enum', value: 'x' };
    const chosen = { category_id: 10, name: 'Método', type: 'enum', option_ids: [1], option_names: ['Survey'] };

    expect(valueFor([old, chosen], METHOD)).toBe(chosen);
    expect(valueFor([old], METHOD)).toBe(old);
    expect(valueFor([], METHOD)).toBeUndefined();
  });
});

describe('ArticleScreen', () => {
  let reader: FakeProjectReader;

  beforeEach(() => {
    reader = new FakeProjectReader();
    reader.articles.push(
      anArticle({
        id: 5,
        title: 'Revisão sistemática',
        authors: 'Silva, A.',
        year: 2021,
        journal: 'Revista X',
        doi: '10.1/abc',
        abstract: 'Resumo do artigo.',
      }),
      anArticle({ id: 6, title: 'Sem arquivo' }),
    );
    reader.pdfs.set(5, new Uint8Array([37, 80, 68, 70]));
  });

  it('shows the metadata, the abstract and the DOI link, and leads to the PDF and back to the project', async () => {
    renderLibrary(reader, '/articles/5');

    expect(await screen.findByRole('heading', { name: 'Revisão sistemática' })).toBeInTheDocument();
    expect(screen.getByText('Silva, A. · 2021 · Revista X')).toBeInTheDocument();
    expect(screen.getByText('Resumo do artigo.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'doi:10.1/abc' })).toHaveAttribute('href', 'https://doi.org/10.1/abc');
    expect(await screen.findByRole('link', { name: 'Ler PDF' })).toHaveAttribute('href', '/articles/5/pdf');
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/projects/1');
  });

  it('says an article has no PDF, and nothing marked', async () => {
    renderLibrary(reader, '/articles/6');

    expect(await screen.findByText('Este artigo não tem PDF no celular.')).toBeInTheDocument();
    expect(screen.getByText('Nada marcado neste artigo.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Categorias' })).not.toBeInTheDocument();
  });

  it('does not say the PDF is missing while the phone is still looking for it', async () => {
    reader.pdfSize = () => new Promise(() => undefined);
    renderLibrary(reader, '/articles/5');
    await screen.findByText('Resumo do artigo.');

    expect(screen.queryByText('Este artigo não tem PDF no celular.')).not.toBeInTheDocument();
  });

  it('says an article was not found', async () => {
    renderLibrary(reader, '/articles/404');

    expect(await screen.findByText('Artigo não encontrado.')).toBeInTheDocument();
  });

  it('lists each highlight with its note and a link to its page, and the loose notes once', async () => {
    reader.annotations.push(
      { id: 1, article_id: 5, content_markdown: 'nota do trecho', created_at: '' },
      { id: 2, article_id: 5, content_markdown: 'nota solta', created_at: '' },
    );
    reader.highlights.push({
      id: '9',
      article_id: 5,
      color: '#ffd400',
      content_text: 'trecho marcado',
      position_data: '{"boundingRect":{"pageNumber":4}}',
      annotation_id: 1,
      comment: 'nota do trecho',
    });
    renderLibrary(reader, '/articles/5');

    const marked = (await screen.findByText('trecho marcado')).closest('li')!;
    expect(within(marked).getByText('nota do trecho')).toBeInTheDocument();
    expect(marked).toHaveStyle({ borderLeftColor: '#ffd400' });
    expect(screen.getAllByText('nota do trecho')).toHaveLength(1);
    expect(screen.getByText('nota solta')).toBeInTheDocument();
    expect(within(marked).getByRole('link', { name: 'Página 4' })).toHaveAttribute('href', '/articles/5/pdf?page=4');
  });

  describe('categories', () => {
    beforeEach(() => {
      reader.categories.push(METHOD, TAGS, NOTE);
      reader.articleCategories.push(
        { article_id: 5, category_id: 10, name: 'Método', type: 'enum', option_ids: [1], option_names: ['Survey'] },
        { article_id: 5, category_id: 12, name: 'Observação', type: 'text', value: 'reler' },
      );
    });

    it('chooses one option of a single-choice category', async () => {
      renderLibrary(reader, '/articles/5');
      const field = await screen.findByLabelText('Método');
      expect(field).toHaveValue('1');

      fireEvent.change(field, { target: { value: '2' } });

      await waitFor(() => expect(reader.written).toEqual(['setArticleCategory(5, 10, 2)']));
    });

    it('clears a single-choice category', async () => {
      renderLibrary(reader, '/articles/5');

      fireEvent.change(await screen.findByLabelText('Método'), { target: { value: '' } });

      await waitFor(() => expect(reader.written).toEqual(['setArticleCategory(5, 10, null)']));
    });

    it('adds an option of a several-choices category, as ids joined by commas', async () => {
      reader.articleCategories.push({
        article_id: 5,
        category_id: 11,
        name: 'Temas',
        type: 'multiselect',
        option_ids: [1],
        option_names: ['Survey'],
      });
      renderLibrary(reader, '/articles/5');
      const themes = await screen.findByRole('group', { name: 'Temas' });
      expect(within(themes).getByLabelText('Survey')).toBeChecked();

      fireEvent.click(within(themes).getByLabelText('Estudo de caso'));

      await waitFor(() => expect(reader.written).toEqual(['setArticleCategory(5, 11, 1,2)']));
    });

    it('saves a text category when the field is left, and only if it changed', async () => {
      renderLibrary(reader, '/articles/5');
      const field = await screen.findByLabelText('Observação');

      fireEvent.blur(field);
      expect(reader.written).toEqual([]);
      fireEvent.change(field, { target: { value: 'citar na introdução' } });
      fireEvent.blur(field);

      await waitFor(() => expect(reader.written).toEqual(['setArticleCategory(5, 12, citar na introdução)']));
    });

    it('saves a text that was typed when the screen goes away without leaving the field', async () => {
      const { unmount } = renderLibrary(reader, '/articles/5');
      fireEvent.change(await screen.findByLabelText('Observação'), { target: { value: 'citar' } });

      unmount();

      expect(reader.written).toEqual(['setArticleCategory(5, 12, citar)']);
    });

    it('answers a yes or no category, and clears it', async () => {
      reader.categories.push(category({ id: 13, name: 'Lido', type: 'boolean' }));
      reader.articleCategories.push({ article_id: 5, category_id: 13, name: 'Lido', type: 'boolean', value: 'false' });
      renderLibrary(reader, '/articles/5');
      const field = await screen.findByLabelText('Lido');
      expect(field).toHaveDisplayValue('Não');

      fireEvent.change(field, { target: { value: 'true' } });
      fireEvent.change(field, { target: { value: '' } });

      await waitFor(() =>
        expect(reader.written).toEqual(['setArticleCategory(5, 13, true)', 'setArticleCategory(5, 13, null)']),
      );
    });

    it('shows a list with no options as text, for there is nothing to choose', async () => {
      reader.categories.push(category({ id: 14, name: 'Vazia', type: 'enum', parsedOptions: [] }));
      renderLibrary(reader, '/articles/5');

      expect(await screen.findByText('Vazia')).toBeInTheDocument();
      expect(screen.queryByLabelText('Vazia')).not.toBeInTheDocument();
    });

    it('follows what a sync brought, but keeps what is being typed', async () => {
      const workspace = new FakeWorkspaceSignal();
      renderLibrary(reader, '/articles/5', { workspace });
      const note = await screen.findByLabelText('Observação');
      const setNote = (value: string) => {
        reader.articleCategories[1] = { ...reader.articleCategories[1], value };
        reader.articleCategories[0] = { ...reader.articleCategories[0], option_ids: [value === 'a' ? 2 : 1] };
        act(() => workspace.announce());
      };

      setNote('a');
      await waitFor(() => expect(note).toHaveValue('a'));
      fireEvent.change(note, { target: { value: 'digitando' } });
      setNote('b');
      await waitFor(() => expect(screen.getByLabelText('Método')).toHaveValue('1'));

      expect(note).toHaveValue('digitando');
    });
  });
});

/** An open PDF that draws nothing: records which pages were asked for, and whether it was closed. */
class FakePdf implements PdfPages {
  pageRatio = 1.4;
  drawn: number[] = [];
  closed = false;
  failOnPage: number | null = null;

  constructor(readonly pageCount: number) {}

  async renderPage(pageNumber: number): Promise<void> {
    if (pageNumber === this.failOnPage) throw new Error('página corrompida');
    this.drawn.push(pageNumber);
  }

  close(): void {
    this.closed = true;
  }
}

describe('PdfScreen', () => {
  let reader: FakeProjectReader;
  let pdf: FakePdf;
  let opened: Uint8Array[];
  const openPdf = async (bytes: Uint8Array) => {
    opened.push(bytes);
    return pdf;
  };

  beforeEach(() => {
    window.localStorage.clear();
    reader = new FakeProjectReader();
    reader.articles.push(anArticle({ id: 5, title: 'A' }));
    reader.pdfs.set(5, new Uint8Array([37, 80, 68, 70]));
    pdf = new FakePdf(3);
    opened = [];
  });

  it("opens the article's PDF one page at a time, with room reserved by the page's proportions", async () => {
    renderLibrary(reader, '/articles/5/pdf', { openPdf });

    const page = await screen.findByRole('figure');
    expect(page).toHaveAttribute('aria-label', 'Página 1');
    expect(screen.getByRole('heading', { name: 'A · p. 1 de 3' })).toBeInTheDocument();
    expect(opened).toEqual([new Uint8Array([37, 80, 68, 70])]);
    const canvas = page.querySelector('canvas')!;
    expect(parseFloat(canvas.style.height) / parseFloat(canvas.style.width)).toBeCloseTo(1.4);
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute('href', '/articles/5');
  });

  it('turns the pages with the bar, and stops at the last one', async () => {
    renderLibrary(reader, '/articles/5/pdf', { openPdf });
    await screen.findByRole('figure');

    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));

    expect(screen.getByRole('figure')).toHaveAttribute('aria-label', 'Página 3');
    expect(address()).toBe('/articles/5/pdf?page=3');
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled();
    await waitFor(() => expect(pdf.drawn).toContain(3));
  });

  it('opens on the page of the address, and lists the marks to jump to', async () => {
    reader.highlights.push({
      id: '1',
      article_id: 5,
      color: 'yellow',
      content_text: 'trecho da primeira',
      position_data: '{"boundingRect":{"pageNumber":1}}',
    });
    renderLibrary(reader, '/articles/5/pdf?page=2', { openPdf });
    expect(await screen.findByRole('figure')).toHaveAttribute('aria-label', 'Página 2');

    fireEvent.click(screen.getByRole('button', { name: 'Marcações deste PDF' }));
    fireEvent.click(screen.getByRole('button', { name: /trecho da primeira/ }));

    // The page changes once the sheet has gone and its history entry with it (see sheetRouter.test.tsx).
    await waitFor(() => expect(screen.getByRole('figure')).toHaveAttribute('aria-label', 'Página 1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the address while the marks are listed, so the entry of the list stays the top one', async () => {
    renderLibrary(reader, '/articles/5/pdf?page=2', { openPdf });
    await screen.findByRole('figure');
    fireEvent.click(screen.getByRole('button', { name: 'Marcações deste PDF' }));

    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));

    expect(screen.getByRole('dialog', { name: 'Marcações deste PDF' })).toBeInTheDocument();
    expect(address()).toBe('/articles/5/pdf?page=2');
  });

  it('says when a page cannot be drawn and still draws the next one', async () => {
    pdf.failOnPage = 1;
    renderLibrary(reader, '/articles/5/pdf', { openPdf });
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível desenhar a página 1.');

    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await waitFor(() => expect(pdf.drawn).toEqual([2]));
  });

  it('says when the article has no PDF here', async () => {
    reader.pdfs.clear();
    renderLibrary(reader, '/articles/5/pdf', { openPdf });

    expect(await screen.findByText('Este artigo não tem PDF disponível aqui.')).toBeInTheDocument();
    expect(opened).toEqual([]);
  });

  it('closes the PDF when the screen is left', async () => {
    const view = renderLibrary(reader, '/articles/5/pdf', { openPdf });
    await screen.findByRole('figure');
    await waitFor(() => expect(pdf.drawn).toEqual([1]));

    view.unmount();

    expect(pdf.closed).toBe(true);
  });
});
