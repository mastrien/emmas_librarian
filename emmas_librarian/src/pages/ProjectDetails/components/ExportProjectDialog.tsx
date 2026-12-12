import React, { useState } from 'react';
import { Modal } from '../../../components/common/Modal';
import { ModalFooter } from '../../../components/common/ModalFooter';
import { Button } from '../../../components/common/Button';
import {
  DEFAULT_EXPORT_SELECTION,
  type ExportPackage,
  type ProjectExportSelection,
} from '../../../types/projectExport';
import './exportProjectDialog.css';

interface Choice {
  name: ExportPackage;
  label: string;
  /** Nothing of this goes without that package, so it cannot be chosen alone. */
  needs?: ExportPackage;
}

const GROUPS: { title: string; choices: Choice[] }[] = [
  {
    title: 'Artigos',
    choices: [
      { name: 'openArticles', label: 'De acesso aberto' },
      { name: 'openPdfs', label: 'PDFs dos de acesso aberto', needs: 'openArticles' },
      { name: 'restrictedArticles', label: 'De acesso restrito ou desconhecido' },
      { name: 'restrictedPdfs', label: 'PDFs dos de acesso restrito', needs: 'restrictedArticles' },
    ],
  },
  {
    title: 'Trabalho no projeto',
    choices: [
      { name: 'notes', label: 'Notas e grifos' },
      { name: 'categories', label: 'Categorias e valores' },
      { name: 'screening', label: 'Triagem: critérios, rótulos e decisões' },
      { name: 'prisma', label: 'Dados do PRISMA' },
      { name: 'investigations', label: 'Investigações com IA e auditorias' },
      { name: 'questionSets', label: 'Conjuntos de perguntas' },
      { name: 'searchHistory', label: 'Histórico de buscas' },
      { name: 'quickAccess', label: 'Acesso rápido e seus arquivos' },
      { name: 'projectTexts', label: 'Sobre o projeto e rascunho' },
      { name: 'diary', label: 'Diário' },
      { name: 'diaryVersions', label: 'Versões antigas do diário' },
      { name: 'trash', label: 'Itens que estão na lixeira' },
    ],
  },
  {
    title: 'Não vão por padrão',
    choices: [
      { name: 'monitors', label: 'Monitoramento de buscas', needs: 'searchHistory' },
      { name: 'conversations', label: 'Conversas de "Perguntar" só sobre este projeto' },
    ],
  },
];

interface ExportProjectDialogProps {
  onExport: (selection: ProjectExportSelection) => void;
  onClose: () => void;
}

/**
 * What goes into the shared project file (Arca 264), each package taken whole; it opens with what always went.
 *
 * @example <ExportProjectDialog onExport={(selection) => save(selection)} onClose={close} />
 */
export const ExportProjectDialog: React.FC<ExportProjectDialogProps> = ({ onExport, onClose }) => {
  const [selection, setSelection] = useState<ProjectExportSelection>(DEFAULT_EXPORT_SELECTION);
  const toggle = (name: ExportPackage) => setSelection((now) => ({ ...now, [name]: !now[name] }));
  return (
    <Modal
      label="Exportar projeto"
      title="Exportar projeto"
      description="Escolha o que vai no arquivo .emmapcarc."
      onClose={onClose}
      width={520}
    >
      <div className="export-project">
        {GROUPS.map((group) => (
          <fieldset key={group.title} className="export-project__group">
            <legend>{group.title}</legend>
            {group.choices.map((choice) => {
              const blocked = choice.needs !== undefined && !selection[choice.needs];
              return (
                <label key={choice.name} className="export-project__choice">
                  <input
                    type="checkbox"
                    checked={selection[choice.name] && !blocked}
                    disabled={blocked}
                    onChange={() => toggle(choice.name)}
                  />
                  {choice.label}
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
      <ModalFooter hint="Chaves de API nunca vão no arquivo">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="primary" onClick={() => onExport(selection)}>
          Exportar
        </Button>
      </ModalFooter>
    </Modal>
  );
};
