import React, { useState } from 'react';
import type { DiaryEntry } from '../../../types';
import { Modal } from '../Modal';
import { ModalFooter } from '../ModalFooter';
import { Button } from '../Button';
import { LabeledField } from '../LabeledField';
import { SegmentedControl } from '../SegmentedControl';
import { pagesInPeriod, type DiaryPeriod } from './diaryExport';

export type DiaryFormat = 'txt' | 'md' | 'json' | 'pdf';

const FORMATS: { value: DiaryFormat; label: string }[] = [
  { value: 'md', label: 'Markdown' },
  { value: 'txt', label: 'Texto' },
  { value: 'pdf', label: 'PDF' },
  { value: 'json', label: 'JSON' },
];

const SCOPES = [
  { value: 'all' as const, label: 'Todas as páginas' },
  { value: 'period' as const, label: 'Um período' },
];

const ALL: DiaryPeriod = { from: '', to: '' };

const pageCount = (n: number) => (n === 1 ? '1 página' : `${n} páginas`);

interface ExportDiaryDialogProps {
  entries: DiaryEntry[];
  onExport: (format: DiaryFormat, pages: DiaryEntry[]) => void;
  onClose: () => void;
}

/**
 * Chooses the format and the pages of the diary to export (Arca 196): all of them or a period.
 *
 * @example <ExportDiaryDialog entries={entries} onExport={save} onClose={close} />
 */
export const ExportDiaryDialog: React.FC<ExportDiaryDialogProps> = ({ entries, onExport, onClose }) => {
  const [format, setFormat] = useState<DiaryFormat>('md');
  const [scope, setScope] = useState<'all' | 'period'>('all');
  const [period, setPeriod] = useState<DiaryPeriod>(ALL);
  const pages = pagesInPeriod(entries, scope === 'all' ? ALL : period);
  const set = (key: keyof DiaryPeriod) => (value: string) => setPeriod((now) => ({ ...now, [key]: value }));
  return (
    <Modal label="Exportar diário" title="Exportar diário" onClose={onClose} width={440}>
      <div className="modal-form">
        <SegmentedControl label="Formato" options={FORMATS} value={format} onChange={setFormat} />
        <SegmentedControl label="Páginas" options={SCOPES} value={scope} onChange={setScope} />
        {scope === 'period' && (
          <div className="diary-export__period">
            <LabeledField label="De" type="date" value={period.from} onChange={set('from')} />
            <LabeledField label="Até" type="date" value={period.to} onChange={set('to')} />
          </div>
        )}
      </div>
      <ModalFooter hint={pageCount(pages.length)}>
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="primary" disabled={pages.length === 0} onClick={() => onExport(format, pages)}>
          Exportar
        </Button>
      </ModalFooter>
    </Modal>
  );
};
