import React from 'react';
import { Download } from 'lucide-react';
import { useDialogs } from '../../../../components/common/dialogs/DialogProvider';
import { useProjectService } from '../../../../contexts/ServicesContext';
import { exportWithFeedback } from '../../../../utils/exportWithFeedback';
import type { Article } from '../../../../types';
import { chartsSvg } from './chartExport';

/**
 * "Exportar gráficos" of the overview header (board 154): saves the numbers' charts as one SVG, and says so.
 *
 * @example <ExportChartsButton articles={articles} />
 */
export const ExportChartsButton: React.FC<{ articles: Article[] }> = ({ articles }) => {
  const service = useProjectService();
  const { inform } = useDialogs();
  const save = () => service.saveExportedFile(chartsSvg(articles), 'graficos.svg');
  const exportCharts = () => exportWithFeedback(save, 'SVG', inform, 'Gráficos exportados em SVG.');
  return (
    <button type="button" className="btn-ghost" onClick={() => void exportCharts()}>
      <Download size={16} aria-hidden="true" /> Exportar gráficos
    </button>
  );
};
