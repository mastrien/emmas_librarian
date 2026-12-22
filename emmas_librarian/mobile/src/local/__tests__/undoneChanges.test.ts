import { beforeEach, describe, expect, it } from 'vitest';
import type { DecidedChange } from '../../../../core/sync/PendingChangeStore';
import { LocalLibrary } from '../LocalLibrary';
import { describeUndone } from '../undoneChanges';

let library: LocalLibrary;

beforeEach(() => {
  let counter = 0;
  library = LocalLibrary.empty('phone-1', { now: () => 't', newUuid: () => `uuid-${(counter += 1)}` });
  const fields = { name: 'Tese', deleted_at: null };
  library.applyRemote([
    { opId: 'r', deviceId: 'desktop', entity: 'projects', uuid: 'p-1', kind: 'insert', fields, changedAt: 't' },
  ]);
});

const writePage = (day: number, content: string) =>
  library.create('project_diary', { project_id: 'p-1', entry_date: `2026-11-${day}`, content });

const decided = (status: DecidedChange['status']): DecidedChange[] =>
  library.pendingOperations().map(({ opId }) => ({ opId, status, reason: null }));

describe('describeUndone', () => {
  it('says what it was, why, and what had been written', () => {
    writePage(21, 'Li dois artigos.');

    expect(describeUndone(library, decided('rejected'))).toMatchObject([
      { sign: '+', label: 'Página do diário · 21 de novembro', text: 'Li dois artigos.', why: 'refused' },
    ]);
    expect(describeUndone(library, decided('skipped'))).toMatchObject([{ why: 'unfit' }]);
  });

  it('makes one line of several changes of a row, with the latest text, and one for each other row', () => {
    const page = writePage(21, 'um');
    writePage(20, 'outro dia');
    library.update('project_diary', page.uuid, { content: 'um dois' });

    expect(describeUndone(library, decided('rejected')).map((change) => change.text)).toEqual(['um dois', 'outro dia']);
  });

  it('keeps the text of a link whose later change did not touch it', () => {
    const link = library.create('project_documents', { project_id: 'p-1', title: 'Edital', url: 'https://e.org' });
    library.update('project_documents', link.uuid, { title: 'Edital novo' });

    expect(describeUndone(library, decided('rejected'))).toMatchObject([
      { label: 'Link alterado · Edital novo', text: 'https://e.org' },
    ]);
  });

  it('leaves out what still waits, and has no text for a change that wrote none', () => {
    writePage(21, 'ainda espera');
    const link = library.create('project_documents', { project_id: 'p-1', title: 'Vazio', url: ' ' });
    const refused = library.pendingOperations().find((operation) => operation.uuid === link.uuid)!;

    expect(describeUndone(library, [{ opId: refused.opId, status: 'rejected', reason: null }])).toMatchObject([
      { label: 'Link novo · Vazio', text: null },
    ]);
  });
});
