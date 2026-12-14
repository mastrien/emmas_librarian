import React from 'react';
import { Download } from 'lucide-react';
import { PageHeader } from '../PageHeader';

/**
 * The title of the diary section with its export beside it (Arca 420). The diary draws its own header, not the
 * project's section header, because exporting first saves what the open page still holds.
 *
 * Usage:
 *   <DiaryHeader canExport={entries.length > 0} onExport={ask} />
 */
export const DiaryHeader: React.FC<{ canExport: boolean; onExport: () => void }> = ({ canExport, onExport }) => (
  <PageHeader
    title="Diário"
    titleExtra={
      <button
        type="button"
        className="row-icon-button"
        aria-label="Exportar diário"
        title="Exportar diário"
        disabled={!canExport}
        onClick={onExport}
      >
        <Download size={17} />
      </button>
    }
  />
);
