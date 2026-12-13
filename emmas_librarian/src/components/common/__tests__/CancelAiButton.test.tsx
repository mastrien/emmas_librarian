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
});
