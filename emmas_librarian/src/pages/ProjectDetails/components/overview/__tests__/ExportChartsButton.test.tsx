import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DialogProvider } from '../../../../../components/common/dialogs/DialogProvider';
import { ServicesProvider } from '../../../../../contexts/ServicesContext';
import { FakeProjectService } from '../../../../../services/__tests__/fakes/FakeProjectService';
import type { Article } from '../../../../../types';
import { ExportChartsButton } from '../ExportChartsButton';

const articles = [{ id: 1, title: 'A', status: 'new', year: 2020 } as Article];

function renderButton(service = FakeProjectService.create()) {
  render(
    <ServicesProvider apiService={service}>
      <DialogProvider>
        <ExportChartsButton projectId={1} articles={articles} />
      </DialogProvider>
    </ServicesProvider>,
  );
  return service;
}

// The button asks which charts first; this takes the window as it opens.
async function exportAll() {
  fireEvent.click(screen.getByRole('button', { name: 'Exportar gráficos…' }));
  fireEvent.click(await screen.findByRole('button', { name: /^Exportar \d+$/ }));
}

describe('ExportChartsButton', () => {
  it('saves the charts as an SVG file and says it was done', async () => {
    const service = renderButton();

    await exportAll();

    await waitFor(() => expect(service.saveExportedFile).toHaveBeenCalledOnce());
    const [content, name] = service.saveExportedFile.mock.calls[0];
    expect(name).toBe('graficos.svg');
    expect(content).toContain('<svg');
    expect(await screen.findByText('Gráficos exportados em SVG.')).toBeInTheDocument();
  });

  it('adds a chart for each structured category of the project', async () => {
    const service = FakeProjectService.create();
    service.getProjectCategories.mockResolvedValue([{ id: 7, project_id: 1, name: 'Usa ERA5', type: 'boolean' }]);
    service.getAllProjectArticleCategories.mockResolvedValue([
      { article_id: 1, category_id: 7, name: 'Usa ERA5', type: 'boolean', value: 'true' },
    ]);
    renderButton(service);

    await exportAll();

    await waitFor(() => expect(service.saveExportedFile).toHaveBeenCalledOnce());
    expect(service.saveExportedFile.mock.calls[0][0]).toContain('>Usa ERA5</text>');
    expect(service.saveExportedFile.mock.calls[0][0]).toContain('>Sim</text>');
  });

  it('says nothing when the save window was cancelled', async () => {
    const service = FakeProjectService.create();
    service.saveExportedFile.mockResolvedValue(false);
    renderButton(service);

    await exportAll();

    await waitFor(() => expect(service.saveExportedFile).toHaveBeenCalled());
    expect(screen.queryByText('Gráficos exportados em SVG.')).not.toBeInTheDocument();
  });

  it('tells why the export failed', async () => {
    const service = FakeProjectService.create();
    service.saveExportedFile.mockRejectedValue(new Error('disco cheio'));
    renderButton(service);

    await exportAll();

    expect(await screen.findByText(/disco cheio/)).toBeInTheDocument();
  });

  it('saves only the charts left marked', async () => {
    const service = renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Exportar gráficos…' }));

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Editoras' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exportar 2' }));

    await waitFor(() => expect(service.saveExportedFile).toHaveBeenCalledOnce());
    expect(service.saveExportedFile.mock.calls[0][0]).toContain('Bases de origem');
    expect(service.saveExportedFile.mock.calls[0][0]).not.toContain('Editoras');
  });

  it('has nothing to export with every chart unmarked, and marks them all again', async () => {
    renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Exportar gráficos…' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Desmarcar todos' }));
    expect(screen.getByRole('button', { name: 'Exportar 0' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Marcar todos' }));

    expect(screen.getByRole('button', { name: 'Exportar 3' })).toBeEnabled();
  });
});
