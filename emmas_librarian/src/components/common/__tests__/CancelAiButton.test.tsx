import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ServicesProvider } from '../../../contexts/ServicesContext';
import { FakeProjectService } from '../../../services/__tests__/fakes/FakeProjectService';
import { CancelAiButton } from '../CancelAiButton';

describe('CancelAiButton', () => {
  it('cancels the AI calls of its kind', () => {
    const service = FakeProjectService.create();
    render(
      <ServicesProvider apiService={service}>
        <CancelAiButton scope="metadata" />
      </ServicesProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(service.cancelAi).toHaveBeenCalledWith('metadata');
  });

  it('says at once that it is cancelling, and cannot be pressed twice (Arca 419)', () => {
    const service = FakeProjectService.create();
    service.cancelAi.mockReturnValue(new Promise<void>(() => undefined));
    render(
      <ServicesProvider apiService={service}>
        <CancelAiButton scope="summary" />
      </ServicesProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelando...' }));

    expect(screen.getByRole('button', { name: 'Cancelando...' })).toBeDisabled();
    expect(service.cancelAi).toHaveBeenCalledOnce();
  });

  it('can be pressed again when the cancel itself fails', async () => {
    const service = FakeProjectService.create();
    service.cancelAi.mockRejectedValue(new Error('ipc'));
    render(
      <ServicesProvider apiService={service}>
        <CancelAiButton scope="summary" />
      </ServicesProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(await screen.findByRole('button', { name: 'Cancelar' })).toBeEnabled();
  });
});
