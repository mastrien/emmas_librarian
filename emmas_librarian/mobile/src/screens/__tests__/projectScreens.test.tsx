import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import { MemoryRouter } from 'react-router-dom';
import type { LocalWorkspace } from '../../local/LocalWorkspace';
import { SessionProvider } from '../../session/SessionContext';
import { ArticlesTab, matchingArticles } from '../ArticlesTab';
import { webAddress } from '../LinksTab';
import { anArticle, FakeProjectReader } from './fakes/FakeProjectReader';
import { FakeWorkspaceSignal } from './fakes/FakeWorkspaceSignal';
import { renderLibrary } from './fakes/renderLibrary';

const address = () => screen.getByTestId('address').textContent;

describe('ProjectsScreen', () => {
  it('lists the projects, offers to pair, and leads into one', async () => {
    const reader = new FakeProjectReader();
    reader.projects.push({ id: 2, name: 'Artigo de revisão', created_at: '' });
    renderLibrary(reader, '/projects');

    const project = await screen.findByText('Artigo de revisão');
    expect(screen.getByRole('link', { name: 'Pareie com o computador' })).toHaveAttribute('href', '/sync');

    fireEvent.click(project);

    expect(address()).toBe('/projects/2');
    expect(await screen.findByText('Nenhum artigo neste projeto.')).toBeInTheDocument();
  });

  it('creates a project and lists it', async () => {
    const reader = new FakeProjectReader();
    renderLibrary(reader, '/projects');
    await screen.findByText('Tese');

    fireEvent.change(screen.getByLabelText('Nome do projeto'), { target: { value: ' Ideias ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar projeto' }));

    expect(await screen.findByText('Ideias')).toBeInTheDocument();
    expect(reader.written).toEqual(['createProject(Ideias)']);
  });

  it('says what to do when the library did not load, keeps the reason at hand, and tries again', async () => {
    const reader = new FakeProjectReader();
    reader.failWith = 'O armazenamento falhou';
    renderLibrary(reader, '/projects');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Não consegui abrir. Tente de novo.');
    expect(alert).toHaveTextContent('O armazenamento falhou');

    reader.failWith = null;
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Tese')).toBeInTheDocument();
  });
});

describe('the articles of a project', () => {
  it('tells which ones have their PDF on the phone', async () => {
    const reader = new FakeProjectReader();
    reader.articles = [anArticle({ id: 1, title: 'Baixado' }), anArticle({ id: 2, title: 'Sem PDF' })];
    reader.pdfs.set(1, new Uint8Array([37]));

    renderLibrary(reader, '/projects/1');

    expect(await screen.findByRole('link', { name: /Baixado/ })).toHaveTextContent('PDF no celular');
    expect(screen.getByRole('link', { name: /Sem PDF/ })).not.toHaveTextContent('PDF no celular');
  });
});

describe('the list of articles open while a download ends', () => {
  it('starts telling that the PDF is on the phone', async () => {
    const reader = new FakeProjectReader();
    reader.articles = [anArticle({ id: 1, title: 'Baixado' })];
    const workspace = new FakeWorkspaceSignal();
    render(
      <SessionProvider reader={reader} workspace={workspace as unknown as LocalWorkspace}>
        <MemoryRouter>
          <ArticlesTab projectId={1} />
        </MemoryRouter>
      </SessionProvider>,
    );
    expect(await screen.findByRole('link', { name: /Baixado/ })).not.toHaveTextContent('PDF no celular');

    reader.pdfs.set(1, new Uint8Array([37]));
    await act(async () => workspace.announce());

    expect(screen.getByRole('link', { name: /Baixado/ })).toHaveTextContent('PDF no celular');
  });
});

describe('matchingArticles', () => {
  const articles = [
    anArticle({ id: 1, title: 'Revisão sistemática', authors: 'Silva, A.' }),
    anArticle({ id: 2, title: 'Survey' }),
  ];

  it.each([
    ['revisao', ['Revisão sistemática']],
    ['SILVA', ['Revisão sistemática']],
    ['  ', ['Revisão sistemática', 'Survey']],
    ['nada', []],
  ])('finds %j ignoring case and accents', (text, titles) => {
    expect(matchingArticles(articles, text).map((article) => article.title)).toEqual(titles);
  });
});

describe('ProjectScreen: articles', () => {
  let reader: FakeProjectReader;

  beforeEach(() => {
    reader = new FakeProjectReader();
    reader.articles.push(
      anArticle({ id: 5, title: 'Revisão sistemática', authors: 'Silva, A.', year: 2021 }),
      anArticle({ id: 6, title: 'Survey', status: 'archived' }),
    );
  });

  it('names the project, lists its articles with their status, and opens one', async () => {
    renderLibrary(reader, '/projects/1');
    const row = (await screen.findByText('Revisão sistemática')).closest('a')!;

    expect(screen.getByRole('heading', { level: 1, name: 'Artigos' })).toBeInTheDocument();
    expect(await screen.findByText('Tese')).toBeInTheDocument();
    expect(within(row).getByText('Novo')).toBeInTheDocument();
    expect(within(row).getByText(/Silva, A\. · 2021/)).toBeInTheDocument();
    expect(screen.getByText('Arquivado')).toBeInTheDocument();

    fireEvent.click(row);
    expect(address()).toBe('/articles/5');
    expect(await screen.findByText('Nada marcado neste artigo.')).toBeInTheDocument();
  });

  it('gives each state the class the stylesheet has a rule for, with its word visible', async () => {
    reader.articles.push(anArticle({ id: 7, title: 'Meta-análise', status: 'read' }));
    renderLibrary(reader, '/projects/1');
    await screen.findByText('Meta-análise');
    const css = fs.readFileSync(path.join(__dirname, '../../styles.css'), 'utf8');

    const shown = { Novo: 'm-badge--new', Lido: 'm-badge--read', Arquivado: 'm-badge--archived' };
    for (const [word, className] of Object.entries(shown)) {
      expect(screen.getByText(word)).toHaveClass(className);
      expect(css, `no rule for .${className}`).toContain(`\n.${className} {`);
    }
  });

  it('filters by title or author and says when nothing matches', async () => {
    renderLibrary(reader, '/projects/1');
    await screen.findByText('Survey');

    fireEvent.change(screen.getByLabelText('Filtrar artigos'), { target: { value: 'silva' } });
    expect(screen.queryByText('Survey')).not.toBeInTheDocument();
    expect(screen.getByText('Revisão sistemática')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filtrar artigos'), { target: { value: 'zzz' } });
    expect(screen.getByText('Nenhum artigo com esse texto.')).toBeInTheDocument();
  });

  it('says how many changes of the project wait for the computer', async () => {
    reader.standing = { origin: 'synced', pendingChanges: 2 };
    renderLibrary(reader, '/projects/1');

    expect(await screen.findByText('2 aguardando o computador')).toBeInTheDocument();
  });

  it('says a project has no articles, and moves between the tabs by the address', async () => {
    reader.articles = [];
    renderLibrary(reader, '/projects/1/articles');
    expect(await screen.findByText('Nenhum artigo neste projeto.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Diário' }));

    expect(await screen.findByLabelText('Página de hoje')).toBeInTheDocument();
    expect(address()).toBe('/projects/1/diary');
    expect(screen.getByRole('link', { name: 'Diário' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('ProjectScreen: diary, one page at a time', () => {
  let reader: FakeProjectReader;
  const TODAY = '2026-11-14';

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 14, 10, 0));
    reader = new FakeProjectReader();
    reader.diary.push(
      { id: 1, project_id: 1, entry_date: '2026-11-10', content: 'Li o primeiro.' },
      { id: 2, project_id: 1, entry_date: '2026-11-12', content: 'Li o segundo.' },
    );
    return () => vi.useRealTimers();
  });

  it('opens on today, with the page before one tap away', async () => {
    renderLibrary(reader, '/projects/1/diary');
    expect(await screen.findByLabelText('Página de hoje')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));

    expect(await screen.findByLabelText(/Página de 12 de novembro/)).toHaveValue('Li o segundo.');
    expect(screen.queryByText('Li o primeiro.')).not.toBeInTheDocument();
  });

  it('goes back through the pages and forward again', async () => {
    renderLibrary(reader, '/projects/1/diary');
    await screen.findByLabelText('Página de hoje');
    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(await screen.findByLabelText(/Página de 10 de novembro/)).toHaveValue('Li o primeiro.');
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));

    expect(await screen.findByLabelText(/Página de 12 de novembro/)).toBeInTheDocument();
  });

  it('opens a calendar from the date, marks the days with a page, and jumps to one', async () => {
    renderLibrary(reader, '/projects/1/diary');
    await screen.findByLabelText('Página de hoje');

    fireEvent.click(screen.getByRole('button', { name: 'Escolher outra página' }));
    const calendar = screen.getByRole('dialog', { name: 'Escolher página do diário' });
    expect(within(calendar).getByText('novembro de 2026')).toBeInTheDocument();
    expect(within(calendar).getByRole('button', { name: /^Dia 14 de novembro de 2026/ })).toHaveAttribute(
      'aria-current',
      'date',
    );
    expect(within(calendar).getByRole('button', { name: 'Dia 10 de novembro de 2026, com página' })).toHaveClass(
      'has-page',
    );
    expect(within(calendar).getByRole('button', { name: 'Dia 11 de novembro de 2026' })).not.toHaveClass('has-page');

    fireEvent.click(within(calendar).getByRole('button', { name: 'Dia 10 de novembro de 2026, com página' }));

    expect(await screen.findByLabelText(/Página de 10 de novembro/)).toHaveValue('Li o primeiro.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('goes to a page of another month from the calendar, and reopens on the month of the page', async () => {
    reader.diary.push({ id: 99, project_id: 1, entry_date: '2026-09-30', content: 'Li em setembro.' });
    renderLibrary(reader, '/projects/1/diary');
    await screen.findByLabelText('Página de hoje');
    const openCalendar = () => fireEvent.click(screen.getByRole('button', { name: 'Escolher outra página' }));
    openCalendar();
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(screen.getByRole('heading', { name: 'setembro de 2026' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dia 30 de setembro de 2026, com página' }));
    expect(await screen.findByLabelText(/Página de 30 de setembro/)).toHaveValue('Li em setembro.');

    openCalendar();
    expect(screen.getByRole('heading', { name: 'setembro de 2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(screen.getByRole('heading', { name: 'outubro de 2026' })).toBeInTheDocument();
  });

  it('tells today apart from the page that is open, in the label and in aria-current', async () => {
    renderLibrary(reader, '/projects/1/diary');
    await screen.findByLabelText('Página de hoje');
    fireEvent.click(screen.getByRole('button', { name: 'Escolher outra página' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dia 10 de novembro de 2026, com página' }));
    await screen.findByLabelText(/Página de 10 de novembro/);

    fireEvent.click(screen.getByRole('button', { name: 'Escolher outra página' }));
    const calendar = screen.getByRole('dialog', { name: 'Escolher página do diário' });

    const open = within(calendar).getByRole('button', { name: 'Dia 10 de novembro de 2026, com página, aberto agora' });
    expect(open).not.toHaveAttribute('aria-current');
    const today = calendar.querySelector('[aria-current="date"]');
    expect(today).toHaveTextContent('14');
    expect(today).toHaveAccessibleName(/^Dia 14 de novembro de 2026(, com página)?$/);
  });

  it('writes on a day without a page, and comes back to today in one tap', async () => {
    renderLibrary(reader, '/projects/1/diary');
    await screen.findByLabelText('Página de hoje');
    fireEvent.click(screen.getByRole('button', { name: 'Escolher outra página' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dia 11 de novembro de 2026' }));
    expect(await screen.findByLabelText(/Página de 11 de novembro/)).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: 'Escolher outra página' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ir para hoje' }));

    expect(await screen.findByLabelText('Página de hoje')).toBeInTheDocument();
  });

  it("saves today's page and keeps the confirmation on screen", async () => {
    renderLibrary(reader, '/projects/1/diary');
    const editor = await screen.findByLabelText('Página de hoje');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();

    fireEvent.change(editor, { target: { value: 'Do celular.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(reader.written).toEqual([`saveDiaryEntry(1, ${TODAY}, Do celular.)`]));
    expect(await screen.findByLabelText('Página de hoje')).toHaveValue('Do celular.');
    expect(screen.getByText('Salvo no celular.')).toBeInTheDocument();
  });

  it("continues today's page when it already has text", async () => {
    reader.diary.push({ id: 3, project_id: 1, entry_date: TODAY, content: 'De manhã.' });
    renderLibrary(reader, '/projects/1/diary');
    expect(await screen.findByLabelText('Página de hoje')).toHaveValue('De manhã.');
  });

  it('says that only the page written here waits for the computer', async () => {
    reader.pendingDiaryDates = () => ['2026-11-12'];
    renderLibrary(reader, '/projects/1/diary');
    await screen.findByLabelText('Página de hoje');
    expect(screen.queryByText(/aguardando o computador/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));

    expect(await screen.findByText('Escrito no celular · aguardando o computador')).toBeInTheDocument();
  });

  it('says when the page could not be saved, and keeps the text', async () => {
    reader.failWrites = true;
    renderLibrary(reader, '/projects/1/diary');
    fireEvent.change(await screen.findByLabelText('Página de hoje'), { target: { value: 'Rascunho' } });

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Não foi possível salvar. Tente de novo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Página de hoje')).toHaveValue('Rascunho');
  });
});

describe('webAddress', () => {
  it.each([
    ['https://example.org/a', 'https://example.org/a'],
    [' example.org/edital ', 'https://example.org/edital'],
    ['http://x.org', 'http://x.org/'],
  ])('reads %j as %s', (text, address) => {
    expect(webAddress(text)).toBe(address);
  });

  it.each(['', '   ', 'javascript:alert(1)', 'file:///etc/passwd', 'ht tp://x'])('refuses %j', (text) => {
    expect(webAddress(text)).toBeNull();
  });
});

describe('ProjectScreen: quick access', () => {
  let reader: FakeProjectReader;

  beforeEach(() => {
    reader = new FakeProjectReader();
    reader.documents.push(
      {
        id: 7,
        project_id: 1,
        title: 'Edital',
        url: 'https://example.org/edital',
        category: 'Chamadas',
        created_at: '',
      },
      { id: 8, project_id: 1, title: 'Normas', local_file_path: 'C:/docs/normas.pdf', created_at: '' },
    );
  });

  it('opens a link in the browser and tells the desktop it was opened', async () => {
    renderLibrary(reader, '/projects/1/links');
    const link = (await screen.findByText('Edital')).closest('a')!;

    // jsdom does not navigate; the click handler is what is under test.
    link.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(link);

    expect(link).toHaveAttribute('href', 'https://example.org/edital');
    expect(link).toHaveAttribute('target', '_blank');
    expect(within(link).getByText('Chamadas · example.org')).toBeInTheDocument();
    expect(reader.written).toEqual(['markDocumentOpened(7)']);
  });

  it('shows a document that is a file of the desktop without a link', async () => {
    renderLibrary(reader, '/projects/1/links');

    const row = (await screen.findByText('Normas')).closest('li')!;
    expect(within(row).queryByRole('link')).not.toBeInTheDocument();
    expect(within(row).getByText('arquivo no computador')).toBeInTheDocument();
  });

  it('adds a link, completing the address, and lists it', async () => {
    renderLibrary(reader, '/projects/1/links');
    fireEvent.change(await screen.findByLabelText('Título do link'), { target: { value: ' Periódico ' } });
    fireEvent.change(screen.getByLabelText('Endereço do link'), { target: { value: 'example.org/revista' } });

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));

    expect(await screen.findByText('Periódico')).toBeInTheDocument();
    expect(reader.written).toEqual(['addQuickLink(1, Periódico, https://example.org/revista)']);
    expect(screen.getByLabelText('Título do link')).toHaveValue('');
  });

  it.each([
    ['no title', '', 'https://example.org'],
    ['an address that is not of the web', 'X', 'javascript:alert(1)'],
  ])('refuses a link with %s and adds nothing', async (_label, title, url) => {
    renderLibrary(reader, '/projects/1/links');
    fireEvent.change(await screen.findByLabelText('Título do link'), { target: { value: title } });
    fireEvent.change(screen.getByLabelText('Endereço do link'), { target: { value: url } });

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Dê um título e um endereço da web');
    expect(reader.written).toEqual([]);
  });

  it('says when there are no documents, with the form to add one', async () => {
    renderLibrary(new FakeProjectReader(), '/projects/1/links');

    expect(await screen.findByText('Nenhum documento de acesso rápido.')).toBeInTheDocument();
    expect(screen.getByLabelText('Título do link')).toBeInTheDocument();
  });
});
