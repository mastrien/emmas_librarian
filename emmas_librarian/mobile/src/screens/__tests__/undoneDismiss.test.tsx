import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { LocalWorkspace } from '../../local/LocalWorkspace';
import { MemoryWorkspaceStorage } from '../../local/__tests__/fakes/MemoryWorkspaceStorage';
import { SessionProvider } from '../../session/SessionContext';
import { DesktopFixture } from '../../sync/__tests__/support/DesktopFixture';
import { SyncScreen } from '../SyncScreen';

/** The network to the computer, which can stop answering at a given call until it is let go. */
class PausableNetwork {
  private calls = 0;
  private pauseAt = Infinity;
  private letGo: () => void = () => undefined;
  private arrived: () => void = () => undefined;

  constructor(private readonly desktop: DesktopFixture) {}

  readonly send: typeof fetch = async (url, init) => {
    this.calls += 1;
    if (this.calls === this.pauseAt) {
      this.arrived();
      await new Promise<void>((resolve) => (this.letGo = resolve));
    }
    return this.desktop.send(url, init);
  };

  /** Resolves when the call that many calls from now is held. */
  pauseAfter(calls: number): Promise<void> {
    this.pauseAt = this.calls + calls + 1;
    return new Promise((resolve) => (this.arrived = resolve));
  }

  resume = (): void => this.letGo();
}

let desktop: DesktopFixture;

beforeEach(() => {
  desktop = new DesktopFixture();
  desktop.run("INSERT INTO projects (name) VALUES ('P')");
});

afterEach(() => desktop.close());

async function pairedPhone(network: PausableNetwork): Promise<LocalWorkspace> {
  const storage = new MemoryWorkspaceStorage();
  let counter = 0;
  const phone = await LocalWorkspace.open({
    state: storage,
    pdfs: storage.pdfs,
    identity: storage,
    wipe: () => storage.wipe(),
    crypto: desktop.crypto,
    send: network.send,
    clock: { now: () => '2026-11-21T09:00:00.000Z', newUuid: () => `phone-${(counter += 1)}` },
    deviceName: 'Pixel of Ana',
  });
  await phone.pair(await desktop.pairingText());
  await phone.syncNow();
  return phone;
}

async function refusedPage(phone: LocalWorkspace, date: string, text: string): Promise<void> {
  await phone.reader.writer.saveDiaryEntry(1, date, text);
  await phone.syncNow();
  desktop.store.reject(desktop.store.listPending().map((change) => change.operation.opId));
}

it('clears only what was on screen: what a running sync undid meanwhile is still shown at its end', async () => {
  const network = new PausableNetwork(desktop);
  const phone = await pairedPhone(network);
  await refusedPage(phone, '2026-11-20', 'aviso antigo');
  await phone.syncNow();
  await refusedPage(phone, '2026-11-21', 'ainda não visto');
  render(
    <MemoryRouter>
      <SessionProvider reader={phone.reader} leave={() => undefined} workspace={phone}>
        <SyncScreen />
      </SessionProvider>
    </MemoryRouter>,
  );

  // The first round (hello and exchange) undoes the page; the sync then asks once more whether there is anything left.
  const secondRound = network.pauseAfter(2);
  fireEvent.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
  await act(() => secondRound);
  expect(phone.undoneList()).toHaveLength(2);
  expect(screen.queryByText('ainda não visto')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Limpar a lista' }));
  expect(screen.queryByText('aviso antigo')).not.toBeInTheDocument();
  network.resume();

  expect(await screen.findByRole('button', { name: 'Sincronizar agora' })).toBeEnabled();
  expect(screen.getByText('ainda não visto')).toBeInTheDocument();
  expect(screen.queryByText('aviso antigo')).not.toBeInTheDocument();
});
