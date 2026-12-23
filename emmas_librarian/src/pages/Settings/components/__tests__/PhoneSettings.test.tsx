import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ServicesProvider } from '../../../../contexts/ServicesContext';
import { FakeProjectService } from '../../../../services/__tests__/fakes/FakeProjectService';
import { FakeDialogs, FakeDialogsProvider } from '../../../../components/common/dialogs/__tests__/fakes/FakeDialogs';
import { PhoneSettings } from '../PhoneSettings';

function show(offered: boolean): FakeProjectService {
  const service = FakeProjectService.create();
  render(
    <ServicesProvider apiService={service}>
      <FakeDialogsProvider dialogs={new FakeDialogs()}>
        <PhoneSettings offered={offered} />
      </FakeDialogsProvider>
    </ServicesProvider>,
  );
  return service;
}

describe('PhoneSettings', () => {
  it('only says it is coming in a published build, with nothing to turn on and no call to the server', () => {
    const service = show(false);

    expect(screen.getByRole('heading', { name: 'Em breve' })).toBeInTheDocument();
    expect(screen.getByText(/está em desenvolvimento e vai entrar em breve/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(service.getRemoteAccessStatus).not.toHaveBeenCalled();
  });

  it('shows the controls where the phone access is offered', async () => {
    show(true);

    expect(await screen.findByText('Permitir sincronização pela rede local')).toBeInTheDocument();
    expect(await screen.findByText('Sincronizar com o celular')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Em breve' })).not.toBeInTheDocument();
  });
});
