import { app, dialog, shell, clipboard } from 'electron';
import type { UpdateSafetyService } from './UpdateSafetyService';
import type { UpdateStateRecord } from './UpdateTypes';

// package.json "repository"; a wrong owner here sends users in trouble to a 404.
const RELEASES_URL = 'https://github.com/mastrien/emmas_librarian/releases';

export interface RecoverySystemBridge {
  showMessageBoxSync(options: Electron.MessageBoxSyncOptions): number;
  openExternal(url: string): Promise<void>;
  writeClipboardText(text: string): void;
  quitApp(): void;
}

/**
 * E2E runs cannot click a native message box: E2E_MOCK_RECOVERY_CHOICE answers it (button index) and the
 * title (and detail) go to stdout so the spec can tell which box was shown. Undefined outside E2E.
 *
 * Usage:
 *   mockedRecoveryChoice({ title: 'Erro' }, { E2E_MOCK_RECOVERY_CHOICE: '0' }); // 0, logs "[E2E recovery dialog] Erro"
 */
export function mockedRecoveryChoice(
  options: Electron.MessageBoxSyncOptions,
  env: Record<string, string | undefined>,
): number | undefined {
  const choice = env.E2E_MOCK_RECOVERY_CHOICE;
  if (choice === undefined) return undefined;
  const detail = options.detail ? ` | ${options.detail.replace(/\s+/g, ' ')}` : '';
  console.log(`[E2E recovery dialog] ${options.title}${detail}`);
  return Number(choice);
}

export const defaultRecoveryBridge: RecoverySystemBridge = {
  showMessageBoxSync: (options) => mockedRecoveryChoice(options, process.env) ?? dialog.showMessageBoxSync(options),
  openExternal: (url) => shell.openExternal(url),
  writeClipboardText: (text) => clipboard.writeText(text),
  quitApp: () => app.quit(),
};

type RecoveryAction = 'restore' | 'download' | 'copy' | 'quit';

interface RecoveryPrompt {
  message: string;
  detail: string;
  /** The buttons in order; the first is the default. One is 'quit', which is also what Esc does. */
  options: { action: RecoveryAction; label: string }[];
}

const databasePrompt = (version: string, error: string): RecoveryPrompt => ({
  message: `A atualização para a versão v${version} encontrou uma falha de validação.`,
  detail: `Erro: ${error}\n\nSeus dados estão protegidos no snapshot pré-atualização. Escolha uma ação:`,
  options: [
    { action: 'restore', label: 'Restaurar Dados Anteriores (Recomendado)' },
    { action: 'download', label: 'Baixar Versão Estável Anterior' },
    { action: 'copy', label: 'Copiar Relatório de Erro' },
    { action: 'quit', label: 'Sair' },
  ],
});

// The library is fine here, so going back in time is not the first thing to offer.
const windowPrompt = (version: string, error: string): RecoveryPrompt => ({
  message: `A versão v${version} abriu a biblioteca, mas a janela não carregou.`,
  detail:
    `Erro: ${error}\n\nO problema é no programa, não nos seus dados: a biblioteca passou na verificação. Saia e abra ` +
    'o app de novo. Se acontecer outra vez, instale a versão anterior.',
  options: [
    { action: 'quit', label: 'Sair' },
    { action: 'download', label: 'Baixar Versão Anterior' },
    { action: 'copy', label: 'Copiar Relatório de Erro' },
    { action: 'restore', label: 'Restaurar Dados Anteriores' },
  ],
});

/**
 * Provides emergency recovery and rollback options when post-update startup verification fails.
 *
 * Usage:
 *   const recovery = new RecoveryService(safetyService);
 *   recovery.handlePostUpdateFailure(error, state);
 */
export class RecoveryService {
  constructor(
    private readonly safetyService: UpdateSafetyService,
    private readonly bridge: RecoverySystemBridge = defaultRecoveryBridge,
  ) {}

  public buildErrorReport(error: string, state?: UpdateStateRecord | null): string {
    return [
      "=== Emma's Librarian Update Recovery Report ===",
      `Timestamp: ${new Date().toISOString()}`,
      `From Version: ${state?.fromVersion || 'unknown'}`,
      `Target Version: ${state?.targetVersion || 'unknown'}`,
      `Snapshot Path: ${state?.snapshotPath || 'none'}`,
      `Error Detail: ${error}`,
      '==============================================',
    ].join('\n');
  }

  /** The updated version could not open or check the library. */
  public handlePostUpdateFailure(error: string, state?: UpdateStateRecord | null): void {
    this.offer(databasePrompt(state?.targetVersion || 'recente', error), error, state);
  }

  /** The library opened and passed the check, but the window of the updated version did not load (#21). */
  public handleWindowFailure(error: string, state?: UpdateStateRecord | null): void {
    this.offer(windowPrompt(state?.targetVersion || 'recente', error), error, state);
  }

  private offer(prompt: RecoveryPrompt, error: string, state?: UpdateStateRecord | null): void {
    const { message, detail, options } = prompt;
    const choice = this.bridge.showMessageBoxSync({
      type: 'error',
      title: "Emma's Librarian - Erro de Atualização",
      message,
      detail,
      buttons: options.map(({ label }) => label),
      defaultId: 0,
      cancelId: options.findIndex(({ action }) => action === 'quit'),
    });
    this.run(options[choice]?.action ?? 'quit', this.buildErrorReport(error, state), state);
  }

  private run(action: RecoveryAction, report: string, state?: UpdateStateRecord | null): void {
    if (action === 'restore') {
      this.executeSnapshotRollback(state);
    } else if (action === 'download') {
      this.openReleasesUrl(state?.fromVersion);
    } else if (action === 'copy') {
      this.bridge.writeClipboardText(report);
      this.bridge.quitApp();
    } else {
      this.bridge.quitApp();
    }
  }

  private executeSnapshotRollback(state?: UpdateStateRecord | null): void {
    try {
      const { preRestoreBackupPath } = this.safetyService.restorePreUpdateSnapshot();
      const savedCopy = preRestoreBackupPath
        ? `

O banco de antes da restauração foi guardado em:
${preRestoreBackupPath}`
        : '';
      this.bridge.showMessageBoxSync({
        type: 'info',
        title: 'Restauração Concluída',
        message: 'O banco de dados voltou ao estado de antes da atualização.',
        detail: restoredDetail(state?.fromVersion, savedCopy),
        buttons: ['OK'],
      });
    } catch (err: unknown) {
      this.bridge.showMessageBoxSync({
        type: 'error',
        title: 'Erro na Restauração',
        message: 'Não foi possível restaurar automaticamente o snapshot.',
        detail: String(err),
        buttons: ['OK'],
      });
    }
    this.bridge.quitApp();
  }

  private openReleasesUrl(fromVersion?: string): void {
    const url = fromVersion ? `${RELEASES_URL}/tag/v${fromVersion}` : RELEASES_URL;
    this.bridge.openExternal(url).finally(() => this.bridge.quitApp());
  }
}

// Restoring puts the data back; it does not reinstall the old program. Saying otherwise sent people to
// reopen the same broken version expecting the old one.
function restoredDetail(fromVersion: string | undefined, savedCopy: string): string {
  const previous = fromVersion ? `v${fromVersion}` : 'anterior';
  return (
    `Os dados voltaram ao estado da versão ${previous}, mas o programa continua na versão nova. ` +
    `Se ela falhar de novo, instale a versão ${previous} pela página de versões e abra o app em seguida.${savedCopy}`
  );
}
