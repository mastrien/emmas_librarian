import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DialogProvider } from '../../../../../components/common/dialogs/DialogProvider';
import { ServicesProvider } from '../../../../../contexts/ServicesContext';
import { FakeProjectService } from '../../../../../services/__tests__/fakes/FakeProjectService';
import { ExportProjectButton } from '../ExportProjectButton';

describe('ExportProjectButton', () => {
  it('asks what goes in the file and exports the project', async () => {
    const service = FakeProjectService.create();
    render(
      <ServicesProvider apiService={service}>
        <DialogProvider>
          <ExportProjectButton projectId={4} />
        </DialogProvider>
      </ServicesProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Exportar projeto…' }));
    expect(service.exportProject).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));

    await waitFor(() => expect(service.exportProject).toHaveBeenCalledWith(4, expect.any(Object)));
    expect(screen.queryByRole('dialog', { name: 'Exportar projeto' })).not.toBeInTheDocument();
  });
});
