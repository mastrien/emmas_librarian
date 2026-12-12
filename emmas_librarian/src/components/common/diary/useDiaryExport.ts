import { useProjectService } from '../../../contexts/ServicesContext';
import type { DiaryEntry } from '../../../types';
import { exportWithFeedback } from '../../../utils/exportWithFeedback';
import { useDialogs } from '../dialogs/DialogProvider';
import { diaryFileName, diaryJson, diaryMarkdown, diaryText } from './diaryExport';
import { diaryHtml } from './diaryHtml';
import type { DiaryFormat } from './ExportDiaryDialog';

const TEXT_FORMATS = { txt: diaryText, md: diaryMarkdown, json: diaryJson };

/**
 * Saves the chosen diary pages as a file and says how it went.
 *
 * @example const exportDiary = useDiaryExport(projectId); await exportDiary('pdf', pages);
 */
export function useDiaryExport(projectId: number) {
  const service = useProjectService();
  const { inform } = useDialogs();
  return (format: DiaryFormat, pages: DiaryEntry[]) => {
    const save = async () => {
      const project = (await service.getProject(projectId))?.name ?? '';
      const name = diaryFileName(project, format);
      if (format === 'pdf') return service.saveExportedPdf(diaryHtml(project, pages), name);
      return service.saveExportedFile(TEXT_FORMATS[format](project, pages), name);
    };
    return exportWithFeedback(save, format.toUpperCase(), inform, 'Diário exportado.');
  };
}
