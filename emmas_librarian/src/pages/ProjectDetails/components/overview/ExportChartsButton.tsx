import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { useDialogs } from '../../../../components/common/dialogs/DialogProvider';
import { useProjectService } from '../../../../contexts/ServicesContext';
import { exportWithFeedback } from '../../../../utils/exportWithFeedback';
import type { Article } from '../../../../types';
import { categoryCharts, type CategoryChart } from './categoryCharts';
import { ARTICLE_CHARTS, chartsSvg } from './chartExport';
import { ExportChartsDialog } from './ExportChartsDialog';
import './overview.css';

interface ExportChartsButtonProps {
  projectId: number;
  articles: Article[];
  className?: string;
}

// The categories as they are at the click, so values edited since the page opened are in the file. Archived articles
// stay out of them, as on the categories screen.
function useCategoryChartsAtClick(projectId: number, articles: Article[]) {
  const service = useProjectService();
  const { inform } = useDialogs();
  const [charts, setCharts] = useState<CategoryChart[] | null>(null);
  const open = async () => {
    try {
      const [categories, values] = await Promise.all([
        service.getProjectCategories(projectId),
        service.getAllProjectArticleCategories(projectId),
      ]);
      const active = articles.filter((a) => a.status !== 'archived');
      setCharts(categoryCharts(categories, values, active));
    } catch (err) {
      console.error('Failed to read categories for the charts:', err);
      await inform({ title: 'Erro ao exportar', message: String(err) });
    }
  };
  return { charts, open, close: () => setCharts(null) };
}

/**
 * "Exportar gráficos…" of the overview and categories headers: asks which charts and saves them as one SVG (Arca 422).
 *
 * @example <ExportChartsButton projectId={4} articles={articles} />
 */
export const ExportChartsButton: React.FC<ExportChartsButtonProps> = ({ projectId, articles, className }) => {
  const service = useProjectService();
  const { inform } = useDialogs();
  const { charts, open, close } = useCategoryChartsAtClick(projectId, articles);
  const save = (chosen: ReadonlySet<string>) => {
    const svg = chartsSvg(articles, charts ?? [], chosen);
    close();
    const write = () => service.saveExportedFile(svg, 'graficos.svg');
    void exportWithFeedback(write, 'SVG', inform, 'Gráficos exportados em SVG.');
  };
  return (
    <>
      <button type="button" className={className ?? 'btn-ghost'} onClick={() => void open()}>
        <Download size={16} aria-hidden="true" /> Exportar gráficos…
      </button>
      {charts && <ExportChartsDialog choices={[...ARTICLE_CHARTS, ...charts]} onExport={save} onClose={close} />}
    </>
  );
};
