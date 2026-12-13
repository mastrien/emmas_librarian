import React from 'react';
import { Download } from 'lucide-react';
import { useDialogs } from '../../../../components/common/dialogs/DialogProvider';
import { useProjectService } from '../../../../contexts/ServicesContext';
import { exportWithFeedback } from '../../../../utils/exportWithFeedback';
import type { Article } from '../../../../types';
import { categoryCharts } from './categoryCharts';
import { chartsSvg } from './chartExport';

/**
 * "Exportar gráficos" of the overview header (board 154): saves the numbers' charts, and one per structured category,
 * as one SVG, and says so.
 *
 * @example <ExportChartsButton projectId={4} articles={articles} />
 */
export const ExportChartsButton: React.FC<{ projectId: number; articles: Article[] }> = ({ projectId, articles }) => {
  const service = useProjectService();
  const { inform } = useDialogs();
  // Read at the click, so values edited since the page opened are in the file.
  const save = async () => {
    const [categories, values] = await Promise.all([
      service.getProjectCategories(projectId),
      service.getAllProjectArticleCategories(projectId),
    ]);
    return service.saveExportedFile(chartsSvg(articles, categoryCharts(categories, values, articles)), 'graficos.svg');
  };
  const exportCharts = () => exportWithFeedback(save, 'SVG', inform, 'Gráficos exportados em SVG.');
  return (
    <button type="button" className="btn-ghost" onClick={() => void exportCharts()}>
      <Download size={16} aria-hidden="true" /> Exportar gráficos
    </button>
  );
};
