import React, { useState } from 'react';
import { Modal } from '../../../../components/common/Modal';
import { ModalFooter } from '../../../../components/common/ModalFooter';
import { Button } from '../../../../components/common/Button';
import '../exportProjectDialog.css';

export interface ChartChoice {
  key: string;
  title: string;
}

interface ExportChartsDialogProps {
  choices: ChartChoice[];
  onExport: (chosen: ReadonlySet<string>) => void;
  onClose: () => void;
}

/**
 * Which charts go into the SVG (Arca 422); it opens with all of them.
 *
 * @example <ExportChartsDialog choices={[{ key: 'years', title: 'Artigos por ano' }]} onExport={save} onClose={close} />
 */
export const ExportChartsDialog: React.FC<ExportChartsDialogProps> = ({ choices, onExport, onClose }) => {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(choices.map((c) => c.key)));
  const toggle = (key: string) => {
    const next = new Set(chosen);
    if (!next.delete(key)) next.add(key);
    setChosen(next);
  };
  return (
    <Modal
      label="Exportar gráficos"
      title="Exportar gráficos"
      description="Os escolhidos vão num único arquivo SVG."
      onClose={onClose}
      width={460}
    >
      <div className="export-project">
        <div>
          <button type="button" className="overview-link" onClick={() => setChosen(new Set(choices.map((c) => c.key)))}>
            Marcar todos
          </button>
          {' · '}
          <button type="button" className="overview-link" onClick={() => setChosen(new Set())}>
            Desmarcar todos
          </button>
        </div>
        {choices.map((choice) => (
          <label key={choice.key} className="export-project__choice">
            <input type="checkbox" checked={chosen.has(choice.key)} onChange={() => toggle(choice.key)} />
            {choice.title}
          </label>
        ))}
      </div>
      <ModalFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="primary" disabled={chosen.size === 0} onClick={() => onExport(chosen)}>
          Exportar {chosen.size}
        </Button>
      </ModalFooter>
    </Modal>
  );
};
