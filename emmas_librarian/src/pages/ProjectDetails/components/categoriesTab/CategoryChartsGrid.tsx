import React, { useState } from 'react';
import { RankedBars } from '../overview/RankedBars';
import type { CategoryChart } from '../overview/categoryCharts';

const ANSWERS_SHOWN = 6;

const ChartCard: React.FC<{ chart: CategoryChart }> = ({ chart }) => {
  const [all, setAll] = useState(false);
  const total = chart.rows.reduce((sum, row) => sum + row.count, 0);
  const toggle = chart.rows.length > ANSWERS_SHOWN && (
    <button type="button" className="overview-link" onClick={() => setAll((v) => !v)}>
      {all ? `Ver as ${ANSWERS_SHOWN} maiores` : `Ver as ${chart.rows.length}`}
    </button>
  );
  const rows = all ? chart.rows : chart.rows.slice(0, ANSWERS_SHOWN);
  return <RankedBars title={chart.title} rows={rows} aside={total} footer={toggle} />;
};

/**
 * The "Gráficos" view of the categories screen (Arca 422): one card per category that has closed answers.
 *
 * @example <CategoryChartsGrid charts={categoryCharts(categories, values, articles)} />
 */
export const CategoryChartsGrid: React.FC<{ charts: CategoryChart[] }> = ({ charts }) => {
  if (charts.length === 0) {
    return (
      <p className="matrix-no-rows">
        Nenhum gráfico ainda. Entram as categorias de Sim/Não e de lista que têm algum valor; texto livre não vira
        gráfico.
      </p>
    );
  }
  return (
    <div className="category-charts">
      {charts.map((chart) => (
        <ChartCard key={chart.key} chart={chart} />
      ))}
    </div>
  );
};
