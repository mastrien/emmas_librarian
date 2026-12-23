import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { App, type LocalAppEnvironment } from '../../App';
import { LocalWorkspace } from '../../local/LocalWorkspace';
import { MemoryWorkspaceStorage } from '../../local/__tests__/fakes/MemoryWorkspaceStorage';
import { LookProvider } from '../../look/LookContext';
import { DesktopFixture } from '../../sync/__tests__/support/DesktopFixture';
import { DEFAULT_APPEARANCE } from '../../../../src/theme/appearance';

class MapStorage {
  private values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

let desktop: DesktopFixture;
let storage: MemoryWorkspaceStorage;
let counter = 0;
/** What carries the calls; a test replaces it to move the computer to another address. */
let network: typeof fetch;

const appFor = (scan?: () => Promise<string>): LocalAppEnvironment => ({
  minimumSplashMs: 0,
  scan,
  open: () =>
    LocalWorkspace.open({
      state: storage,
      pdfs: storage.pdfs,
      identity: storage,
      wipe: () => storage.wipe(),
      crypto: desktop.crypto,
      send: ((url, init) => network(url, init)) as typeof fetch,
      clock: { now: () => '2026-11-21T09:00:00.000Z', newUuid: () => `p-${(counter += 1)}` },
      deviceName: 'Pixel of Ana',
    }),
});

const renderApp = (scan?: () => Promise<string>) =>
  render(
    <LookProvider initial={DEFAULT_APPEARANCE} storage={new MapStorage()} root={document.documentElement}>
      <App environment={appFor(scan)} />
    </LookProvider>,
  );

beforeEach(() => {
  desktop = new DesktopFixture();
  storage = new MemoryWorkspaceStorage();
  counter = 0;
  network = desktop.send;
  window.location.hash = '#/';
});

afterEach(() => {
  desktop.close();
  document.documentElement.removeAttribute('data-theme');
});

async function goToSettings(): Promise<void> {
  fireEvent.click(await screen.findByRole('link', { name: 'Ajustes' }));
  await screen.findByRole('heading', { name: 'Ajustes' });
}

const backToProjects = () => fireEvent.click(screen.getByRole('link', { name: 'Voltar' }));

async function goToSync(): Promise<void> {
  fireEvent.click(await screen.findByRole('link', { name: 'Sincronização' }));
  await screen.findByRole('heading', { name: 'Sincronização' });
}

async function pairFromSync(): Promise<void> {
  await goToSync();
  fireEvent.change(screen.getByLabelText('Código de pareamento'), { target: { value: await desktop.pairingText() } });
  fireEvent.click(screen.getByRole('button', { name: 'Parear' }));
  await screen.findByRole('button', { name: 'Sincronizar agora' });
}

describe('opening', () => {
  it('shows the logo and name while the library opens, then the projects', async () => {
    renderApp();
    expect(screen.getByRole('heading', { name: "Emma's Librarian" })).toBeInTheDocument();
    expect(screen.getByAltText("Logo do Emma's Librarian")).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Projetos' })).toBeInTheDocument();
  });

  it('says a new phone has its own library and where to pair', async () => {
    renderApp();
    expect(await screen.findByRole('link', { name: 'Pareie com o computador' })).toBeInTheDocument();
    expect(await screen.findByText('Nenhum projeto nesta biblioteca.')).toBeInTheDocument();
  });
});

describe('projects of the phone', () => {
  it('creates a project that stays on the phone and labels it so', async () => {
    renderApp();
    fireEvent.change(await screen.findByLabelText('Nome do projeto'), { target: { value: 'Ideias' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar projeto' }));

    const row = await screen.findByRole('link', { name: /Ideias/ });
    expect(within(row).getByText('Próprio')).toBeInTheDocument();
    expect(row).toHaveTextContent('Criado no celular · só existe aqui');
  });
});

describe('pairing and syncing', () => {
  it('pairs with the pasted code, syncs, and then lists the computer’s project as synced', async () => {
    desktop.run("INSERT INTO projects (name) VALUES ('Revisão sistemática')");
    renderApp();
    await pairFromSync();
    expect(screen.getByText(/Código de verificação/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
    await waitFor(() => expect(screen.getByText(/Última troca (há|agora|em)/)).toBeInTheDocument());
    backToProjects();

    const row = await screen.findByRole('link', { name: /Revisão sistemática/ });
    expect(within(row).getByText('Sincronizado')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Pareie com o computador' })).not.toBeInTheDocument();
  });

  it('says why a code was refused and keeps the form', async () => {
    renderApp();
    await goToSync();
    fireEvent.change(screen.getByLabelText('Código de pareamento'), { target: { value: 'not a code' } });
    fireEvent.click(screen.getByRole('button', { name: 'Parear' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That is not a pairing code');
  });

  it('shows what waits for the computer after writing offline, and the computer decides it in the dry run', async () => {
    desktop.run("INSERT INTO projects (name) VALUES ('Revisão')");
    renderApp();
    await pairFromSync();
    fireEvent.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
    await waitFor(() => expect(screen.getByText(/Última troca (há|agora|em)/)).toBeInTheDocument());

    backToProjects();
    fireEvent.click(await screen.findByRole('link', { name: /Revisão/ }));
    fireEvent.click(await screen.findByRole('link', { name: 'Diário' }));
    fireEvent.change(await screen.findByLabelText('Página de hoje'), { target: { value: 'Escrito sem o computador' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Salvo no celular.')).toBeInTheDocument();
    // The header counts what waits as soon as the page is saved.
    expect(await screen.findByText('1 aguardando o computador')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Projetos' }));
    const waiting = await screen.findByRole('link', { name: /Revisão/ });
    expect(waiting).toHaveTextContent('1 alteração aguardando confirmação no computador');
    fireEvent.click(screen.getByRole('link', { name: 'Sincronização' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sincronizar agora' }));
    await waitFor(() => expect(desktop.store.listPending()).toHaveLength(1));
    expect(screen.getByText(/Aguardando confirmação no computador \(1\)/)).toBeInTheDocument();
    expect(screen.getByRole('listitem')).toHaveTextContent('+Página do diário');

    desktop.applyAllPending();
    // The button reads "Sincronizando…" until every round has ended (the sync now repeats rounds, #208).
    fireEvent.click(await screen.findByRole('button', { name: 'Sincronizar agora' }));
    await waitFor(() => expect(screen.getByText(/Nada aguardando o computador/)).toBeInTheDocument());
    expect(desktop.db.prepare('SELECT content FROM project_diary').get()).toEqual({
      content: 'Escrito sem o computador',
    });
  });
});

describe('the computer at another address', () => {
  const moveComputerTo = (host: string) => {
    network = (async (url: string | URL | Request, init?: RequestInit) => {
      if (new URL(String(url)).host !== host) throw new TypeError('Failed to fetch');
      return desktop.send(url, init);
    }) as typeof fetch;
  };
  const typeAddress = (address: string) => {
    fireEvent.change(screen.getByLabelText('Novo endereço do computador'), { target: { value: address } });
    fireEvent.click(screen.getByRole('button', { name: 'Usar este endereço e sincronizar' }));
  };

  it('asks for the new address as soon as the old one does not answer, and syncs there', async () => {
    renderApp();
    await pairFromSync();
    expect(screen.getByText('192.168.0.10:47811')).toBeInTheDocument();
    expect(screen.queryByLabelText('Novo endereço do computador')).not.toBeInTheDocument();
    moveComputerTo('192.168.0.12:47811');
    fireEvent.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('O computador não respondeu em 192.168.0.10:47811.');

    typeAddress('192.168.0.12');

    expect(await screen.findByText('192.168.0.12:47811')).toBeInTheDocument();
    expect(await screen.findByText('Em dia com o computador')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Novo endereço do computador')).not.toBeInTheDocument();
  });

  it('says once why the address typed was not kept, and leaves it there to correct', async () => {
    renderApp();
    await pairFromSync();
    fireEvent.click(screen.getByRole('button', { name: 'Mudar endereço' }));

    moveComputerTo('192.168.0.12:47811');
    typeAddress('192.168.0.99');

    expect(await screen.findByRole('alert')).toHaveTextContent('O computador não respondeu em 192.168.0.99:47811.');
    expect(screen.getByLabelText('Novo endereço do computador')).toHaveValue('192.168.0.99');
    expect(screen.getByText('192.168.0.10:47811')).toBeInTheDocument();
  });

  it('keeps the form and says why, when something else answers at the address typed', async () => {
    renderApp();
    await pairFromSync();
    moveComputerTo('192.168.0.12:47811');
    fireEvent.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
    await screen.findByLabelText('Novo endereço do computador');
    network = (async () => new Response('{}', { status: 404 })) as typeof fetch;

    typeAddress('192.168.0.50');

    expect(await screen.findByText(/Algo respondeu em 192\.168\.0\.50:47811/)).toBeInTheDocument();
    expect(screen.getByLabelText('Novo endereço do computador')).toHaveValue('192.168.0.50');
    expect(screen.getByText('192.168.0.10:47811')).toBeInTheDocument();
  });

  it('lets the person open the form, and says what is wrong with the address typed', async () => {
    renderApp();
    await pairFromSync();
    fireEvent.click(screen.getByRole('button', { name: 'Mudar endereço' }));

    typeAddress('192.168.0');

    expect(await screen.findByRole('alert')).toHaveTextContent('"192.168.0" não é um endereço.');
    expect(screen.getByText('192.168.0.10:47811')).toBeInTheDocument();
  });
});

describe('unpairing', () => {
  it('asks first, names what would be lost, and then forgets the library', async () => {
    desktop.run("INSERT INTO projects (name) VALUES ('P')");
    renderApp();
    await pairFromSync();
    fireEvent.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
    await waitFor(() => expect(screen.getByText(/Última troca (há|agora|em)/)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Desparear e apagar os dados deste celular' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Desparear' });
    expect(dialog).toHaveTextContent('0 alteração(ões) ainda não aplicadas');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Desparear e apagar' }));

    expect(await screen.findByRole('button', { name: 'Parear' })).toBeInTheDocument();
    expect(storage.identity).toBeNull();
  });

  it('does nothing when cancelled', async () => {
    renderApp();
    await pairFromSync();
    fireEvent.click(screen.getByRole('button', { name: 'Desparear e apagar os dados deste celular' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('button', { name: 'Sincronizar agora' })).toBeInTheDocument();
  });
});

async function syncNow(): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: 'Sincronizar agora' }));
  await waitFor(() => expect(screen.getByText(/Última troca (há|agora|em)/)).toBeInTheDocument());
}

const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Navegação principal' })).getByRole('link', { name });

describe('the four tabs', () => {
  it('open the articles and the diary of the last project seen', async () => {
    desktop.run("INSERT INTO projects (name, created_at) VALUES ('Antigo', '2026-01-01'), ('Novo', '2026-02-01')");
    renderApp();
    await pairFromSync();
    await syncNow();
    backToProjects();
    fireEvent.click(await screen.findByRole('link', { name: /Antigo/ }));
    fireEvent.click(tab('Ajustes'));

    fireEvent.click(tab('Diário'));

    expect(await screen.findByRole('heading', { name: 'Diário' })).toBeInTheDocument();
    expect(await screen.findByText('Antigo')).toBeInTheDocument();
    expect(tab('Diário')).toHaveAttribute('aria-current', 'page');
    fireEvent.click(tab('Artigos'));
    expect(await screen.findByRole('link', { name: 'Acesso rápido' })).toBeInTheDocument();
  });

  it('fall back to the project list when there is no project', async () => {
    renderApp();
    await screen.findByText('Nenhum projeto nesta biblioteca.');

    fireEvent.click(tab('Diário'));

    expect(await screen.findByRole('heading', { name: 'Projetos' })).toBeInTheDocument();
  });
});

describe('the projects screen', () => {
  const seed = () => {
    desktop.run("INSERT INTO projects (name) VALUES ('Mestrado')");
    desktop.run("INSERT INTO projects (name) VALUES ('Vazio')");
    desktop.run("INSERT INTO articles (project_id, title, authors) VALUES (1, 'Ansiedade em estudantes', 'Oliveira')");
  };

  it('counts each project’s articles and says when the last exchange was', async () => {
    seed();
    renderApp();
    await pairFromSync();
    await syncNow();

    backToProjects();

    expect(await screen.findByRole('link', { name: /Mestrado/ })).toHaveTextContent(
      '1 artigo0 PDFs offline0 marcações',
    );
    expect(screen.getByText(/Em dia com o computador/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sincronização' })).toHaveAttribute('href', '#/sync');
  });

  it('finds articles of any project by title or author, ignoring accents', async () => {
    seed();
    renderApp();
    await pairFromSync();
    await syncNow();
    backToProjects();

    fireEvent.change(await screen.findByLabelText('Buscar em projetos e artigos'), { target: { value: 'olivéira' } });

    expect(await screen.findByRole('link', { name: /Ansiedade em estudantes/ })).toHaveTextContent('Mestrado');
    expect(screen.queryByRole('link', { name: /Vazio/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Buscar em projetos e artigos'), { target: { value: 'zzz' } });
    expect(await screen.findByText('Nada com esse texto.')).toBeInTheDocument();
  });

  it('still says when the last exchange was after the app is closed and opened again', async () => {
    seed();
    const first = renderApp();
    await pairFromSync();
    await syncNow();
    first.unmount();
    window.location.hash = '#/sync';

    renderApp();

    expect(await screen.findByText(/Última troca (há|agora|em)/)).toBeInTheDocument();
  });
});

describe('the QR code scanner', () => {
  const openSync = () => {
    window.location.hash = '#/sync';
  };

  it('pairs with what the camera read', async () => {
    openSync();
    renderApp(async () => desktop.pairingText());

    fireEvent.click(await screen.findByRole('button', { name: 'Ler QR code' }));

    expect(await screen.findByRole('button', { name: 'Sincronizar agora' })).toBeInTheDocument();
  });

  it('is not offered where there is no camera to read with', async () => {
    openSync();
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Parear com o computador' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ler QR code' })).not.toBeInTheDocument();
  });
});

describe('appearance', () => {
  it('changes mode, tone and accent on the page, like the desktop', async () => {
    renderApp();
    await goToSettings();

    fireEvent.click(screen.getByRole('button', { name: 'Escuro' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Grafite quente' }));
    expect(document.documentElement.dataset.tone).toBe('warm');
    fireEvent.click(screen.getByRole('button', { name: 'Rosa' }));
    expect(document.documentElement.dataset.accent).toBe('pink');
  });

  it('offers the tones of the mode in use', async () => {
    renderApp();
    await goToSettings();
    expect(screen.getByRole('button', { name: 'Branco quente' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Escuro' }));
    expect(screen.queryByRole('button', { name: 'Branco quente' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Grafite neutro' })).toBeInTheDocument();
  });
});
