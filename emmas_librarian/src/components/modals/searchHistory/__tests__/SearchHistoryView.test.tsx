import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../../../contexts/ServicesContext';
import { FakeProjectService } from '../../../../services/__tests__/fakes/FakeProjectService';
import { FakeDialogs, FakeDialogsProvider } from '../../../common/dialogs/__tests__/fakes/FakeDialogs';
import type { SearchHistoryItem, SearchMonitor } from '../../../../types';
import { SearchHistoryView } from '../SearchHistoryView';
import { StrategyExportMenu } from '../StrategyExportMenu';

const search = (id: number, extra: Partial<SearchHistoryItem> = {}): SearchHistoryItem => ({
  id,
  unified_query: `forecast AND rain ${id}`,
  translated_queries: JSON.stringify({ scopus: `TITLE("forecast") ${id}` }),
  total_results: 46,
  results_breakdown: JSON.stringify({ scopus: { count: 20 }, openalex: { count: 20 } }),
  created_at: '2026-08-07T14:58:00',
  query_state: JSON.stringify({ terms: [{ field: 'title', value: 'forecast' }] }),
  ...extra,
});

async function renderView(history: SearchHistoryItem[], monitors: Partial<SearchMonitor>[] = []) {
  const service = FakeProjectService.create();
  service.getSearchMonitors.mockResolvedValue(monitors as SearchMonitor[]);
  const dialogs = new FakeDialogs();
  const onRevertSearch = vi.fn();
  render(
    <MemoryRouter>
      <ServicesProvider apiService={service}>
        <FakeDialogsProvider dialogs={dialogs}>
          <SearchHistoryView history={history} projectId={3} onRevertSearch={onRevertSearch} />
        </FakeDialogsProvider>
      </ServicesProvider>
    </MemoryRouter>,
  );
  await screen.findByRole('navigation', { name: 'Buscas do projeto' });
  await act(async () => undefined); // the monitors arrive after the first render
  return { service, onRevertSearch, dialogs };
}

const list = () => within(screen.getByRole('navigation', { name: 'Buscas do projeto' }));

describe('SearchHistoryView', () => {
  it('lists each entry with its bases and how many it saved, and opens the first', async () => {
    await renderView([search(2), search(1)]);

    const first = list().getAllByRole('button')[0];
    expect(first).toHaveTextContent('Busca #2');
    expect(first).toHaveTextContent('Scopus · OpenAlex');
    expect(first).toHaveTextContent('46 salvos');
    expect(first).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('heading', { level: 2, name: 'Busca #2' })).toBeInTheDocument();
  });

  it('shows the chosen entry: its query and what each base received', async () => {
    await renderView([search(2), search(1)]);

    fireEvent.click(list().getByRole('button', { name: /Busca #1/ }));

    const detail = within(screen.getByRole('article', { name: 'Busca #1' }));
    expect(detail.getByText('forecast AND rain 1')).toBeInTheDocument();
    expect(detail.getByText('TITLE("forecast") 1')).toBeInTheDocument();
  });

  it('marks a watched search', async () => {
    await renderView([search(2)], [{ search_id: 2, interval_days: 7, failed_bases: [] }]);

    expect(await list().findByText('Monitorada')).toBeInTheDocument();
  });

  it('undoes the chosen search after confirmation', async () => {
    const { onRevertSearch } = await renderView([search(2)]);

    fireEvent.click(screen.getByRole('button', { name: /Desfazer Busca/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Desfazer Busca' }));

    expect(onRevertSearch).toHaveBeenCalledWith(2);
  });

  it('says so when the project has no searches', async () => {
    const service = FakeProjectService.create();
    service.getSearchMonitors.mockReturnValue(new Promise(() => undefined));
    render(
      <MemoryRouter>
        <ServicesProvider apiService={service}>
          <SearchHistoryView history={[]} projectId={3} onRevertSearch={vi.fn()} />
        </ServicesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Nenhuma busca registrada ainda.')).toBeInTheDocument();
  });
});

describe('SearchHistoryView, what each entry tells and offers', () => {
  const stored = (extra: Partial<SearchHistoryItem> = {}) =>
    search(1, {
      translated_queries: JSON.stringify({ openalex: 'radar' }),
      query_state: JSON.stringify({ ast: {}, selectedDbs: ['openalex'], customQueries: {} }),
      ...extra,
    });

  // Traceability: what was asked of each base, what it had, why it stopped and what the search cost.
  it('shows the limits, totals, stops, distinct results and requests recorded for a paged search', async () => {
    const paged = search(2, {
      limit_val: 1000,
      unique_results: 1180,
      query_state: JSON.stringify({
        ast: {},
        selectedDbs: ['openalex', 'wos'],
        customQueries: {},
        limits: { common: 1000, perBase: { wos: 500 } },
      }),
      results_breakdown: JSON.stringify({
        openalex: { count: 1000, requested: 1000, available: 5321, requests: 10 },
        wos: {
          count: 150,
          requested: 500,
          available: 900,
          requests: 4,
          warning: 'a busca parou em 150 de 500 resultados (Erro 429).',
        },
        scopus: { count: 0, requested: 1000, error: 'Chave de API inválida ou expirada' },
      }),
    });

    await renderView([paged]);

    expect(screen.getByText(/até 1.000 por base \(Web of Science 500\)/)).toBeInTheDocument();
    const byBase = within(screen.getByRole('region', { name: 'Resultados por base desta busca' }));
    expect(byBase.getByText('1.000 de 5.321 na base')).toBeInTheDocument();
    expect(byBase.getByText('150 de 900 na base')).toBeInTheDocument();
    expect(byBase.getByText('Web of Science: a busca parou em 150 de 500 resultados (Erro 429).')).toBeInTheDocument();
    expect(byBase.getByText('Scopus: Chave de API inválida ou expirada')).toBeInTheDocument();
    expect(byBase.getByText('Únicos entre as bases: 1.180')).toBeInTheDocument();
    expect(byBase.getByText('Requisições: OpenAlex 10 · Web of Science 4')).toBeInTheDocument();
    // The number's colour tells how each base went: fine, stopped early, failed.
    const count = (name: string) => byBase.getByText(name).closest('tr')!.querySelector('td:last-child')!;
    expect(count('OpenAlex')).toHaveClass('history-breakdown-table__num--ok');
    expect(count('Web of Science')).toHaveClass('history-breakdown-table__num--warning');
    expect(count('Scopus')).toHaveClass('history-breakdown-table__num--error');
    expect(byBase.getByText('Salvos no projeto')).toBeInTheDocument();
  });

  it('keeps the entry readable when its breakdown is malformed', async () => {
    await renderView([search(2, { results_breakdown: '{broken' })]);

    expect(screen.getByRole('article', { name: 'Busca #2' })).toHaveTextContent('forecast AND rain 2');
  });

  it('links a database search to the search page preloaded with it, to edit or to run again (#52)', async () => {
    await renderView([stored()]);

    expect(screen.getByRole('link', { name: /Nova busca a partir desta/ })).toHaveAttribute(
      'href',
      '/projects/3/search?from=1',
    );
    expect(screen.getByRole('link', { name: /Rodar de novo/ })).toHaveAttribute(
      'href',
      '/projects/3/search?from=1&rerun=1',
    );
  });

  it('offers neither link for an import from another project', async () => {
    await renderView([
      stored({ translated_queries: JSON.stringify({ import: 'Origem: Projeto ID 3' }), query_state: undefined }),
    ]);

    expect(screen.queryByRole('link', { name: /Nova busca a partir desta/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Rodar de novo/ })).not.toBeInTheDocument();
  });

  // #67: undoing an entry from outside the searches removes articles PRISMA must know were never identified.
  it('warns about PRISMA before undoing an article added by hand', async () => {
    const manual = search(9, {
      unified_query: 'Adição manual de artigo avulso: Radar',
      translated_queries: '{}',
      results_breakdown: JSON.stringify({ Manual: { count: 1 } }),
    });
    const { onRevertSearch, dialogs } = await renderView([manual]);

    fireEvent.click(screen.getByRole('button', { name: /Desfazer inclusão/ }));

    await waitFor(() => expect(onRevertSearch).toHaveBeenCalledWith(9));
    expect(dialogs.confirmMessage.mock.calls[0][0]).toContain('Atenção (PRISMA)');
  });
});

describe('StrategyExportMenu', () => {
  it('exports the strategy in the chosen format from its menu', async () => {
    const onExport = vi.fn(async () => 'C:/estrategia.md');
    render(
      <FakeDialogsProvider dialogs={new FakeDialogs()}>
        <StrategyExportMenu onExport={onExport} />
      </FakeDialogsProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Exportar estratégia/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Exportar estratégia de busca (Markdown)' }));

    expect(onExport).toHaveBeenCalledWith('md');
  });

  it.each([
    ['says where the file went', 'C:/estrategia.xlsx', 1],
    ['says nothing when the save dialog was cancelled', null, 0],
  ])('%s', async (_case, path, notices) => {
    const dialogs = new FakeDialogs();
    render(
      <FakeDialogsProvider dialogs={dialogs}>
        <StrategyExportMenu onExport={vi.fn().mockResolvedValue(path)} />
      </FakeDialogsProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Exportar estratégia/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Exportar estratégia de busca (XLSX)' }));
    });

    expect(dialogs.informMessage).toHaveBeenCalledTimes(notices);
    if (path) expect(dialogs.informMessage).toHaveBeenCalledWith(expect.stringContaining(path));
  });
});
