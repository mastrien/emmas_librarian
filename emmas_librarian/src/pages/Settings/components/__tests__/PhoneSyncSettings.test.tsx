import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { PhoneSyncSettings } from '../PhoneSyncSettings';
import { ServicesProvider } from '../../../../contexts/ServicesContext';
import { FakeProjectService, REMOTE_ACCESS_OFF } from '../../../../services/__tests__/fakes/FakeProjectService';
import { FakeDialogs, FakeDialogsProvider } from '../../../../components/common/dialogs/__tests__/fakes/FakeDialogs';
import type { PendingPhoneChange, RemoteAccessStatus, SyncPairingInvite } from '../../../../types/remoteAccess';

const ON: RemoteAccessStatus = {
  ...REMOTE_ACCESS_OFF,
  enabled: true,
  port: 47811,
};
const PAIRED: RemoteAccessStatus = {
  ...ON,
  syncDevice: {
    deviceId: 'd1',
    deviceName: 'Pixel da Ana',
    pairedAt: 1_700_000_000_000,
    keyInClear: false,
    verificationCode: '4F2A · 91C7 · D03B · 7E58',
  },
};
const CHANGES: PendingPhoneChange[] = [
  {
    opId: 'a',
    entity: 'project_diary',
    kind: 'insert',
    fields: { entry_date: '2026-11-21', content: 'Página nova' },
    current: null,
    addition: null,
    answer: null,
    changedAt: 't',
  },
  {
    opId: 'b',
    entity: 'annotations',
    kind: 'delete',
    fields: null,
    current: { content_markdown: 'Escala diferente' },
    addition: null,
    answer: null,
    changedAt: 't',
  },
];

let service: FakeProjectService;
let dialogs: FakeDialogs;

const syncToggle = () => screen.getByRole('checkbox', { name: /Permitir sincronização pela rede local/ });

async function show(status: RemoteAccessStatus, changes: PendingPhoneChange[] = []) {
  service.getRemoteAccessStatus.mockResolvedValue(status);
  service.listPhoneChanges.mockResolvedValue(changes);
  render(
    <ServicesProvider apiService={service}>
      <FakeDialogsProvider dialogs={dialogs}>
        <PhoneSyncSettings />
      </FakeDialogsProvider>
    </ServicesProvider>,
  );
  await screen.findByText('Sincronizar com o celular');
}

beforeEach(() => {
  service = FakeProjectService.create();
  dialogs = new FakeDialogs();
});

describe('pairing', () => {
  it('says where the phone app comes from until a phone is paired', async () => {
    await show(REMOTE_ACCESS_OFF);

    const link = screen.getByRole('link', { name: 'github.com/mastrien/emmas_librarian/releases/latest' });
    expect(link).toHaveAttribute('href', 'https://github.com/mastrien/emmas_librarian/releases/latest');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('does not repeat where the app comes from once a phone is paired', async () => {
    await show(PAIRED);

    expect(screen.queryByText(/Ainda não tem o aplicativo/)).not.toBeInTheDocument();
  });

  it('starts off, offering no pairing', async () => {
    await show(REMOTE_ACCESS_OFF);
    expect(syncToggle()).not.toBeChecked();
    expect(screen.queryByRole('button', { name: /Parear um celular para sincronizar/ })).not.toBeInTheDocument();
  });

  it('offers the pairing once the person turns the sync on', async () => {
    service.setRemoteAccessEnabled.mockResolvedValue(ON);
    await show(REMOTE_ACCESS_OFF);

    fireEvent.click(syncToggle());

    expect(await screen.findByRole('button', { name: /Parear um celular para sincronizar/ })).toBeInTheDocument();
    expect(service.setRemoteAccessEnabled).toHaveBeenCalledWith(true);
    expect(syncToggle()).toBeChecked();
  });

  it('moves the switch at once, while the port is still opening', async () => {
    service.setRemoteAccessEnabled.mockReturnValue(new Promise(() => undefined));
    await show(REMOTE_ACCESS_OFF);

    fireEvent.click(syncToggle());

    expect(syncToggle()).toBeChecked();
    expect(screen.queryByRole('button', { name: /Parear um celular para sincronizar/ })).not.toBeInTheDocument();
  });

  it('goes back and says why when the choice could not be saved', async () => {
    service.setRemoteAccessEnabled.mockRejectedValue(new Error('SQLITE_BUSY: database is locked'));
    await show(REMOTE_ACCESS_OFF);

    fireEvent.click(syncToggle());

    expect(await screen.findByRole('alert')).toHaveTextContent('SQLITE_BUSY');
    await waitFor(() => expect(syncToggle()).not.toBeChecked());
  });

  it('goes back to what the computer said, not to the click before, when two clicks fail', async () => {
    const failures: ((reason: Error) => void)[] = [];
    await show(REMOTE_ACCESS_OFF);
    service.setRemoteAccessEnabled.mockImplementation(() => new Promise((_ok, fail) => failures.push(fail)));
    service.getRemoteAccessStatus.mockRejectedValue(new Error('SQLITE_BUSY: database is locked'));
    fireEvent.click(syncToggle());
    fireEvent.click(syncToggle());

    await act(async () => failures.forEach((fail) => fail(new Error('SQLITE_BUSY: database is locked'))));

    expect(syncToggle()).not.toBeChecked();
  });

  it('goes back even when the state cannot be read again', async () => {
    await show(REMOTE_ACCESS_OFF);
    service.setRemoteAccessEnabled.mockRejectedValue(new Error('SQLITE_BUSY: database is locked'));
    service.getRemoteAccessStatus.mockRejectedValue(new Error('SQLITE_BUSY: database is locked'));

    fireEvent.click(syncToggle());

    expect(await screen.findByRole('alert')).toHaveTextContent('SQLITE_BUSY');
    await waitFor(() => expect(syncToggle()).not.toBeChecked());
  });

  it('shows no code that only arrives after the sync was turned off', async () => {
    let arrive: (invite: SyncPairingInvite) => void = () => undefined;
    service.startPhoneSyncPairing.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    await show(ON);
    fireEvent.click(screen.getByRole('button', { name: /Parear um celular para sincronizar/ }));
    fireEvent.click(syncToggle());
    await waitFor(() => expect(syncToggle()).not.toBeChecked());

    await act(async () => arrive({ url: 'x', qrSvg: '<svg/>', expiresAt: '2026-12-23T10:00:00.000Z' }));

    expect(screen.queryByAltText('Código QR de pareamento para sincronizar')).not.toBeInTheDocument();
  });

  it('closes an open code when the sync is turned off', async () => {
    await show(ON);
    fireEvent.click(screen.getByRole('button', { name: /Parear um celular para sincronizar/ }));
    await screen.findByAltText('Código QR de pareamento para sincronizar');

    fireEvent.click(syncToggle());

    await waitFor(() => expect(syncToggle()).not.toBeChecked());
    expect(service.setRemoteAccessEnabled).toHaveBeenCalledWith(false);
    expect(screen.queryByAltText('Código QR de pareamento para sincronizar')).not.toBeInTheDocument();
  });

  it('says why the sync could not start, instead of offering a code', async () => {
    await show({ ...ON, port: null, error: 'listen EACCES: permission denied' });
    expect(screen.getByRole('alert')).toHaveTextContent(/Não foi possível ligar a sincronização: listen EACCES/);
    expect(screen.queryByRole('button', { name: /Parear um celular para sincronizar/ })).not.toBeInTheDocument();
  });

  it('says that the computer is on no network', async () => {
    await show({ ...ON, addresses: [] });
    expect(screen.getByText('Este computador não está em uma rede local.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Parear um celular para sincronizar/ })).not.toBeInTheDocument();
  });

  it('opens a QR code to pair, and closes it', async () => {
    await show(ON);
    fireEvent.click(screen.getByRole('button', { name: /Parear um celular para sincronizar/ }));
    expect(await screen.findByAltText('Código QR de pareamento para sincronizar')).toBeInTheDocument();
    expect(screen.getByText(/em Projetos › Sincronização, leia o código/)).toBeInTheDocument();
    expect(screen.getByText(/mesmo código de verificação/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fechar código' }));
    expect(screen.queryByAltText('Código QR de pareamento para sincronizar')).not.toBeInTheDocument();
  });

  it('says why a pairing could not start', async () => {
    service.startPhoneSyncPairing.mockRejectedValue(new Error('O acesso pelo celular não está ativo'));
    await show(ON);
    fireEvent.click(screen.getByRole('button', { name: /Parear um celular para sincronizar/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('não está ativo');
  });

  it('shows the paired phone with its verification code, and no new pairing button', async () => {
    await show(PAIRED);
    expect(screen.getByText('Pixel da Ana')).toBeInTheDocument();
    expect(screen.getByText('4F2A · 91C7 · D03B · 7E58')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Parear um celular para sincronizar/ })).not.toBeInTheDocument();
  });

  it('shows the address a paired phone looks for', async () => {
    await show(PAIRED);
    expect(screen.getByText('192.168.0.10:47811')).toBeInTheDocument();
  });

  it.each([
    ['the port is closed', { port: null }],
    ['sync is off', { enabled: false }],
    ['this computer is on no network', { addresses: [] }],
  ])('shows no address while %s', async (_label, change) => {
    await show({ ...PAIRED, ...change });
    expect(screen.queryByText(/Endereço deste computador/)).not.toBeInTheDocument();
  });

  it('says nothing about the key while the system vault protects it', async () => {
    await show(PAIRED);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('warns that the phone key is stored in plain text where there is no system vault (#210)', async () => {
    await show({ ...PAIRED, syncDevice: { ...PAIRED.syncDevice!, keyInClear: true } });
    expect(screen.getByRole('alert')).toHaveTextContent(/sem cifra/);
  });

  it('unpairs after asking', async () => {
    await show(PAIRED);
    fireEvent.click(screen.getByRole('button', { name: 'Desparear' }));
    await waitFor(() => expect(service.revokePhoneSync).toHaveBeenCalledTimes(1));
    expect(dialogs.asked[0].message).toContain('A chave dele deixa de funcionar');
  });

  it('keeps the phone when the question is declined', async () => {
    dialogs.confirmMessage.mockReturnValue(false);
    await show(PAIRED);
    fireEvent.click(screen.getByRole('button', { name: 'Desparear' }));
    await waitFor(() => expect(dialogs.asked).toHaveLength(1));
    expect(service.revokePhoneSync).not.toHaveBeenCalled();
  });
});

describe('review of the phone’s changes', () => {
  it('lists each change, the destructive one marked, nothing applied', async () => {
    await show(PAIRED, CHANGES);
    expect(screen.getByText(/2 alteração\(ões\) do celular aguardam/)).toBeInTheDocument();
    expect(screen.getByLabelText('Adicionar: Página nova')).toBeChecked();
    const deletion = screen.getByLabelText('Excluir: Escala diferente').closest('label');
    expect(deletion).toHaveClass('phone-change--danger');
    expect(service.applyPhoneChanges).not.toHaveBeenCalled();
  });

  it('applies what is chosen and refreshes the list', async () => {
    await show(PAIRED, CHANGES);
    fireEvent.click(screen.getByLabelText('Excluir: Escala diferente'));
    service.listPhoneChanges.mockResolvedValue([]);

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar 1' }));

    await waitFor(() => expect(service.applyPhoneChanges).toHaveBeenCalledWith(['a']));
    expect(await screen.findByText('Nenhuma alteração do celular aguardando.')).toBeInTheDocument();
  });

  it('rejects what is chosen', async () => {
    await show(PAIRED, CHANGES);
    fireEvent.click(screen.getByRole('button', { name: 'Rejeitar 2' }));
    await waitFor(() => expect(service.rejectPhoneChanges).toHaveBeenCalledWith(['a', 'b']));
  });

  it('disables both buttons when nothing is chosen', async () => {
    await show(PAIRED, CHANGES);
    fireEvent.click(screen.getByLabelText('Adicionar: Página nova'));
    fireEvent.click(screen.getByLabelText('Excluir: Escala diferente'));
    expect(screen.getByRole('button', { name: 'Aplicar 0' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Rejeitar 0' })).toBeDisabled();
  });

  it('says nothing waits when the list is empty, and refreshes on demand', async () => {
    await show(PAIRED, []);
    expect(screen.getByText('Nenhuma alteração do celular aguardando.')).toBeInTheDocument();
    service.listPhoneChanges.mockResolvedValue(CHANGES);
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar lista de alterações' }));
    expect(await screen.findByText(/2 alteração\(ões\) do celular aguardam/)).toBeInTheDocument();
    expect(screen.getAllByRole('checkbox', { name: /^(Adicionar|Excluir): / })).toHaveLength(2);
  });
});
