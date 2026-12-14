import React from 'react';
import { useProjectService } from '../../../contexts/ServicesContext';
import { useDialogs } from '../../../components/common/dialogs/DialogProvider';
import { exportWithFeedback } from '../../../utils/exportWithFeedback';
import type { ProjectExportSelection } from '../../../types/projectExport';
import { ExportProjectDialog } from './ExportProjectDialog';

/**
 * The choice of what goes into the .emmapcarc and then the saving of it, the same from the articles and from the
 * overview (Arca 423).
 *
 * Usage:
 *   {choosing && <ExportPackageDialog projectId={4} onClose={() => setChoosing(false)} />}
 */
export const ExportPackageDialog: React.FC<{ projectId: number; onClose: () => void }> = ({ projectId, onClose }) => {
  const service = useProjectService();
  const { inform } = useDialogs();
  const save = (selection: ProjectExportSelection) => {
    onClose();
    void exportWithFeedback(() => service.exportProject(projectId, selection), 'Pacote .emmapcarc', inform);
  };
  return <ExportProjectDialog onExport={save} onClose={onClose} />;
};
