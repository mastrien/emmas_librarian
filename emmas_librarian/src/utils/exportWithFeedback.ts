import { failureNotice } from '../components/common/dialogs/failureNotice';
import type { Dialogs } from '../components/common/dialogs/DialogProvider';

/** Window titles of the two outcomes; the E2E answers them by these names. */
export const EXPORT_DONE_TITLE = 'Exportação concluída';
export const EXPORT_FAILED_TITLE = 'Erro ao exportar';

/**
 * Runs an export and tells the user how it went, in the app's message window: where the file was saved, or why it
 * failed. A null path (or false) means the save dialog was cancelled, which needs no message. A saver that only says
 * whether it saved answers true, and `done` replaces the message that would name the path.
 *
 * Usage:
 *   const { inform } = useDialogs();
 *   await exportWithFeedback(() => projectService.exportCsv(project.id), 'CSV', inform);
 *   // "CSV exportado com sucesso para: C:\...\project_1_export.csv"
 */
export async function exportWithFeedback(
  save: () => Promise<string | boolean | null>,
  kind: string,
  inform: Dialogs['inform'],
  done?: string,
): Promise<void> {
  try {
    const saved = await save();
    if (saved)
      await inform({ title: EXPORT_DONE_TITLE, message: done ?? `${kind} exportado com sucesso para: ${saved}` });
  } catch (err) {
    await inform(failureNotice(EXPORT_FAILED_TITLE, `A exportação em ${kind} não foi concluída.`, err));
  }
}
