import { act } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { UpdateSettings, describeSnapshotDate } from '../UpdateSettings';
import type { UpdateStatusResponse } from '../../../../types';

describe('UpdateSettings Component', () => {
  const baseStatus: UpdateStatusResponse = {
    status: 'idle',
    updateInfo: null,
    downloadProgress: null,
    error: null,
    state: null,
  };

  it('renders current version and triggers onCheckForUpdates when clicking check button', async () => {
    const onCheck = vi.fn().mockResolvedValue(undefined);
    render(
      <UpdateSettings
        currentVersion="1.2.0"
        updateStatus={baseStatus}
        onCheckForUpdates={onCheck}
        onDownloadUpdate={vi.fn()}
        onInstallUpdate={vi.fn()}
      />,
    );

    expect(screen.getByText('Versão Instalada: v1.2.0')).toBeInTheDocument();
    const checkBtn = screen.getByText('Verificar Atualizações');
    await act(async () => {
      fireEvent.click(checkBtn);
    });
    expect(onCheck).toHaveBeenCalledTimes(1);
  });

  it('displays up-to-date message when status is not-available', () => {
    render(
      <UpdateSettings
        currentVersion="1.2.0"
        updateStatus={{ ...baseStatus, status: 'not-available' }}
        onCheckForUpdates={vi.fn()}
        onDownloadUpdate={vi.fn()}
        onInstallUpdate={vi.fn()}
      />,
    );

    expect(screen.getByText("Você está utilizando a versão mais recente do Emma's Librarian.")).toBeInTheDocument();
  });

  it('displays available update and triggers onDownloadUpdate', () => {
    const onDownload = vi.fn().mockResolvedValue(undefined);
    render(
      <UpdateSettings
        currentVersion="1.2.0"
        updateStatus={{
          ...baseStatus,
          status: 'available',
          updateInfo: { version: '1.3.0', releaseDate: '2026-10-02', releaseNotes: 'New features' },
        }}
        onCheckForUpdates={vi.fn()}
        onDownloadUpdate={onDownload}
        onInstallUpdate={vi.fn()}
      />,
    );

    expect(screen.getByText('Nova Versão Disponível: v1.3.0')).toBeInTheDocument();
    const downloadBtn = screen.getByText('Baixar Atualização');
    fireEvent.click(downloadBtn);
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it('displays download progress bar when status is downloading', () => {
    render(
      <UpdateSettings
        currentVersion="1.2.0"
        updateStatus={{
          ...baseStatus,
          status: 'downloading',
          downloadProgress: { percent: 64, bytesPerSecond: 2 * 1024 * 1024, transferred: 640, total: 1000 },
        }}
        onCheckForUpdates={vi.fn()}
        onDownloadUpdate={vi.fn()}
        onInstallUpdate={vi.fn()}
      />,
    );

    expect(screen.getByText('Baixando atualização... 64%')).toBeInTheDocument();
    expect(screen.getByText('2.00 MB/s')).toBeInTheDocument();
  });

  // The fill reads --progress; a percent outside 0-100 from the updater must not overflow or invert the bar.
  it.each([
    [64, '64%'],
    [150, '100%'],
    [-5, '0%'],
  ])('sizes the progress fill for %s%% as %s', (percent, width) => {
    const { container } = render(
      <UpdateSettings
        currentVersion="1.2.0"
        updateStatus={{
          ...baseStatus,
          status: 'downloading',
          downloadProgress: { percent, bytesPerSecond: 1, transferred: 1, total: 1 },
        }}
        onCheckForUpdates={vi.fn()}
        onDownloadUpdate={vi.fn()}
        onInstallUpdate={vi.fn()}
      />,
    );

    const fill = container.querySelector('.update-progress-fill') as HTMLElement;
    expect(fill.style.getPropertyValue('--progress')).toBe(width);
  });

  it('displays safety snapshot notice and install button when status is downloaded', () => {
    const onInstall = vi.fn().mockResolvedValue(undefined);
    render(
      <UpdateSettings
        currentVersion="1.2.0"
        updateStatus={{
          ...baseStatus,
          status: 'downloaded',
        }}
        onCheckForUpdates={vi.fn()}
        onDownloadUpdate={vi.fn()}
        onInstallUpdate={onInstall}
      />,
    );

    expect(screen.getByText('Atualização pronta para instalação')).toBeInTheDocument();
    expect(
      screen.getByText(/Um snapshot de segurança do seu banco de dados será gerado automaticamente/),
    ).toBeInTheDocument();
    expect(screen.getByText(/a versão instalada não muda/)).toBeInTheDocument();
    expect(screen.queryByText(/retornar imediatamente/)).not.toBeInTheDocument();
    const installBtn = screen.getByText('Reiniciar e Instalar Atualização');
    fireEvent.click(installBtn);
    expect(onInstall).toHaveBeenCalledTimes(1);
  });

  it('displays error message when status is error', () => {
    render(
      <UpdateSettings
        currentVersion="1.2.0"
        updateStatus={{
          ...baseStatus,
          status: 'error',
          error: 'Connection timeout',
        }}
        onCheckForUpdates={vi.fn()}
        onDownloadUpdate={vi.fn()}
        onInstallUpdate={vi.fn()}
      />,
    );

    expect(screen.getByText('Erro ao processar atualização: Connection timeout')).toBeInTheDocument();
  });

  it('displays rollback section when snapshot exists', () => {
    const onRestore = vi.fn().mockResolvedValue(undefined);
    render(
      <UpdateSettings
        currentVersion="1.2.0"
        updateStatus={{
          ...baseStatus,
          state: {
            status: 'failed',
            fromVersion: '1.1.2',
            targetVersion: '1.2.0',
            snapshotPath: '/backups/pre_update_1.1.2.db.gz',
          },
        }}
        onCheckForUpdates={vi.fn()}
        onDownloadUpdate={vi.fn()}
        onInstallUpdate={vi.fn()}
        onRestoreSnapshot={onRestore}
      />,
    );

    expect(screen.getByText('Rollback de Emergência')).toBeInTheDocument();
    expect(screen.getByText(/Snapshot de antes da última atualização/)).toBeInTheDocument();
    expect(screen.getByText(/Restaurar desfaz o que foi feito depois dessa data/)).toBeInTheDocument();
    const restoreBtn = screen.getByText('Restaurar Dados do Snapshot Pré-Atualização');
    fireEvent.click(restoreBtn);
    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  describe('rollback section over time', () => {
    const renderWithState = (state: NonNullable<typeof baseStatus.state>) =>
      render(
        <UpdateSettings
          currentVersion="1.2.0"
          updateStatus={{ ...baseStatus, state }}
          onCheckForUpdates={vi.fn()}
          onDownloadUpdate={vi.fn()}
          onInstallUpdate={vi.fn()}
          onRestoreSnapshot={vi.fn()}
        />,
      );
    const verified = { status: 'verified' as const, snapshotPath: '/backups/pre_update_1.1.2_1.db.gz' };

    it('is shown shortly after an update that verified fine', () => {
      renderWithState({ ...verified, timestamp: Date.now() - 2 * 24 * 60 * 60 * 1000 });

      expect(screen.getByText('Rollback de Emergência')).toBeInTheDocument();
    });

    it('is hidden once a verified update is months old', () => {
      renderWithState({ ...verified, timestamp: Date.now() - 90 * 24 * 60 * 60 * 1000 });

      expect(screen.queryByText('Rollback de Emergência')).not.toBeInTheDocument();
    });

    it('is hidden after the snapshot was restored', () => {
      renderWithState({ ...verified, status: 'failed', rolledBack: true, timestamp: Date.now() });

      expect(screen.queryByText('Rollback de Emergência')).not.toBeInTheDocument();
    });
  });

  it('shows and hides the release notes of an available update', () => {
    render(
      <UpdateSettings
        currentVersion="1.2.0"
        updateStatus={{
          ...baseStatus,
          status: 'available',
          updateInfo: { version: '1.3.0', releaseNotes: '<p>Corrige o leitor</p>' },
        }}
        onCheckForUpdates={vi.fn()}
        onDownloadUpdate={vi.fn()}
        onInstallUpdate={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ver notas da versão' }));
    expect(screen.getByText('Corrige o leitor')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar notas da versão' }));
    expect(screen.queryByText('Corrige o leitor')).toBeNull();
  });
});

describe('UpdateSettings, an update that never landed (#22)', () => {
  const notApplied: UpdateStatusResponse = {
    status: 'idle',
    updateInfo: null,
    downloadProgress: null,
    error: null,
    state: { status: 'not_applied', fromVersion: '1.2.2', targetVersion: '1.3.0', snapshotPath: '/backups/p.db.gz' },
  };

  function renderWith(updateStatus: UpdateStatusResponse) {
    return render(
      <UpdateSettings
        currentVersion="1.2.2"
        updateStatus={updateStatus}
        onCheckForUpdates={vi.fn()}
        onDownloadUpdate={vi.fn()}
        onInstallUpdate={vi.fn()}
        onRestoreSnapshot={vi.fn()}
      />,
    );
  }

  it('says plainly that the update was started and not applied, and that the library is untouched', () => {
    renderWith(notApplied);

    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent('A atualização para a v1.3.0 foi iniciada, mas não foi aplicada');
    expect(notice).toHaveTextContent('você continua na v1.2.2');
    expect(notice).toHaveTextContent('Sua biblioteca não foi alterada');
  });

  it('does not offer the snapshot rollback, which would only take the library back in time', () => {
    renderWith(notApplied);

    expect(screen.queryByText('Rollback de Emergência')).toBeNull();
  });

  it('shows no notice when nothing is wrong', () => {
    renderWith({ ...notApplied, state: null });

    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('describeSnapshotDate', () => {
  it('formats the snapshot timestamp in Brazilian date and time', () => {
    const timestamp = new Date(2026, 9, 3, 17, 45).getTime();

    expect(describeSnapshotDate(timestamp)).toBe('03/10/2026, 17:45');
  });

  it('falls back to a relative description without a timestamp', () => {
    expect(describeSnapshotDate(undefined)).toBe('antes da última atualização');
  });
});
