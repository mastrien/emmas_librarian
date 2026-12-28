import { describe, it, expect, beforeEach } from 'vitest';
import { describePending } from '../describePending';
import { LocalLibrary, type LibraryClock } from '../LocalLibrary';

class CountingClock implements LibraryClock {
  private counter = 0;
  public now(): string {
    return '2026-11-21T09:00:00.000Z';
  }
  public newUuid(): string {
    this.counter += 1;
    return `uuid-${this.counter}`;
  }
}

let library: LocalLibrary;
let project: string;

const synced = (entity: 'projects' | 'articles', uuid: string, fields: Record<string, string | number | null>) =>
  library.applyRemote([
    { opId: `r-${uuid}`, deviceId: 'desktop', entity, uuid, kind: 'insert', fields, changedAt: 't' },
  ]);

beforeEach(() => {
  library = LocalLibrary.empty('phone-1', new CountingClock());
  project = 'p-1';
  synced('projects', project, { name: 'Tese', deleted_at: null });
  synced('articles', 'a-1', { project_id: project, title: 'Ansiedade', authors: 'Oliveira, M.', year: 2022 });
});

const lines = () => describePending(library).map(({ sign, label }) => `${sign} ${label}`);

describe('describePending', () => {
  it('has nothing to say when nothing waits', () => {
    expect(lines()).toEqual([]);
  });

  it('names a diary page by its day and a mark by its article and page', () => {
    library.create('project_diary', { project_id: project, entry_date: '2026-11-21', content: 'x' });
    library.create('highlights', { article_id: 'a-1', position_data: '{"boundingRect":{"pageNumber":6}}' });

    expect(lines()).toEqual(['+ Página do diário · 21 de novembro', '+ Marcação nova · Oliveira 2022, p. 6']);
  });

  it('names the article by the first surname, whichever way the base wrote the authors (Arca 467)', () => {
    synced('articles', 'a-2', {
      project_id: project,
      title: 'Attosecond',
      authors: 'Szidarovszky, Tamas, Jono, Maho',
      year: 2018,
    });
    library.create('highlights', { article_id: 'a-2', position_data: '{"boundingRect":{"pageNumber":1}}' });

    expect(lines()).toEqual(['+ Marcação nova · Szidarovszky 2018, p. 1']);
  });

  it('uses the surname the record of the base keeps apart (Arca 589)', () => {
    synced('articles', 'a-3', {
      project_id: project,
      title: 'Clima',
      authors: 'Garcia Lopez, Maria Clara',
      csl_json: JSON.stringify({ author: [{ literal: 'Garcia Lopez, Maria Clara' }] }),
      year: 2020,
    });
    library.create('highlights', { article_id: 'a-3', position_data: '{"boundingRect":{"pageNumber":1}}' });

    expect(lines()).toEqual(['+ Marcação nova · Garcia Lopez 2020, p. 1']);
  });

  it('tells a change from a removal, and still names what was removed', () => {
    const link = library.create('project_documents', { project_id: project, title: 'Trello' });
    library.confirm(library.pendingOperations().map((operation) => operation.opId));

    library.update('project_documents', link.uuid, { title: 'Quadro' });
    library.remove('project_documents', link.uuid);

    expect(lines()).toEqual(['~ Link alterado · Quadro', '− Excluir link · Quadro']);
  });
});
