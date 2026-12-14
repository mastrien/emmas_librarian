import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../../../contexts/ServicesContext';
import { FakeProjectService } from '../../../../services/__tests__/fakes/FakeProjectService';
import { FakeDialogs, FakeDialogsProvider } from '../../dialogs/__tests__/fakes/FakeDialogs';
import { DiarySection } from '../../DiarySection';

const entries = [
  { id: 1, project_id: 4, entry_date: '2026-03-05', content: 'primeira' },
  { id: 2, project_id: 4, entry_date: '2026-03-09', content: 'segunda' },
];

async function openExport() {
  const service = FakeProjectService.create();
  service.getDiaryEntries.mockResolvedValue(entries);
  service.getProject.mockResolvedValue({ id: 4, name: 'Tese', created_at: '' });
  const dialogs = new FakeDialogs();
  render(
    <ServicesProvider apiService={service}>
      <FakeDialogsProvider dialogs={dialogs}>
        <DiarySection projectId={4} />
      </FakeDialogsProvider>
    </ServicesProvider>,
  );
  await waitFor(() => expect(screen.getByRole('button', { name: 'Exportar diário' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Exportar diário' }));
  await screen.findByRole('dialog', { name: 'Exportar diário' });
  return { service, dialogs };
}

const exportButton = () => screen.getByRole('button', { name: 'Exportar' });

describe('exporting the diary (Arca 196)', () => {
  it('saves every page as markdown by default, named after the project', async () => {
    const { service, dialogs } = await openExport();
    expect(screen.getByText('2 páginas')).toBeInTheDocument();

    fireEvent.click(exportButton());

    await waitFor(() => expect(service.saveExportedFile).toHaveBeenCalledOnce());
    const [content, name] = service.saveExportedFile.mock.calls[0];
    expect(name).toBe('diario_Tese.md');
    expect(content).toContain('primeira');
    expect(content).toContain('segunda');
    await waitFor(() => expect(dialogs.informed.map((d) => d.message)).toEqual(['Diário exportado.']));
  });

  it('saves only the chosen period, as PDF', async () => {
    const { service } = await openExport();

    fireEvent.click(screen.getByRole('button', { name: 'PDF' }));
    fireEvent.click(screen.getByRole('button', { name: 'Um período' }));
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-03-06' } });
    expect(screen.getByText('1 página')).toBeInTheDocument();
    fireEvent.click(exportButton());

    await waitFor(() => expect(service.saveExportedPdf).toHaveBeenCalledOnce());
    const [html, name] = service.saveExportedPdf.mock.calls[0];
    expect(name).toBe('diario_Tese.pdf');
    expect(html).toContain('segunda');
    expect(html).not.toContain('primeira');
    expect(service.saveExportedFile).not.toHaveBeenCalled();
  });

  it('highlights the page count for a moment when asked to export a period without pages', async () => {
    const { service } = await openExport();
    fireEvent.click(screen.getByRole('button', { name: 'Um período' }));
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2027-01-01' } });
    const count = screen.getByText('0 páginas');
    vi.useFakeTimers();

    fireEvent.click(exportButton());

    expect(count).toHaveClass('diary-export__empty');
    expect(service.saveExportedFile).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(3000));
    expect(count).not.toHaveClass('diary-export__empty');
    vi.useRealTimers();
  });
});
