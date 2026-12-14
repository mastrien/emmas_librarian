import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { ExportPackageDialog } from '../ExportPackageDialog';

/**
 * "Exportar projeto…" of the overview header (Arca 423).
 *
 * @example <ExportProjectButton projectId={4} />
 */
export const ExportProjectButton: React.FC<{ projectId: number }> = ({ projectId }) => {
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      <button type="button" className="btn-ghost" onClick={() => setChoosing(true)}>
        <Download size={16} aria-hidden="true" /> Exportar projeto…
      </button>
      {choosing && <ExportPackageDialog projectId={projectId} onClose={() => setChoosing(false)} />}
    </>
  );
};
