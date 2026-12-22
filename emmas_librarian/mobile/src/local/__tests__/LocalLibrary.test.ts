import { describe, it, expect, beforeEach } from 'vitest';
import { LocalLibrary, type LibraryClock } from '../LocalLibrary';
import type { SyncOperation } from '../../../../core/sync/operations';

class FixedClock implements LibraryClock {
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
let changes = 0;

beforeEach(() => {
  changes = 0;
  library = new LocalLibrary(LocalLibrary.empty('phone-1', new FixedClock()).state, new FixedClock(), () => {
    changes += 1;
  });
});

const remote = (partial: Partial<SyncOperation> & Pick<SyncOperation, 'entity' | 'uuid'>): SyncOperation => ({
  opId: `r-${partial.uuid}`,
  deviceId: 'desktop',
  kind: 'insert',
  fields: {},
  changedAt: 't',
  ...partial,
});

function seedSyncedProject(): string {
  library.applyRemote([remote({ entity: 'projects', uuid: 'p-1', fields: { name: 'Review', deleted_at: null } })]);
  return 'p-1';
}

describe('applyRemote', () => {
  it('adds a row with a local numeric id and keeps the uuid', () => {
    seedSyncedProject();
    expect(library.rows('projects')).toMatchObject([{ id: 1, uuid: 'p-1', name: 'Review' }]);
  });

  it('updates a row it already has instead of duplicating it', () => {
    seedSyncedProject();
    library.applyRemote([remote({ entity: 'projects', uuid: 'p-1', kind: 'update', fields: { name: 'Renamed' } })]);
    expect(library.rows('projects')).toHaveLength(1);
    expect(library.rows('projects')[0].name).toBe('Renamed');
  });

  it('removes a row the computer deleted', () => {
    seedSyncedProject();
    library.applyRemote([remote({ entity: 'projects', uuid: 'p-1', kind: 'delete', fields: null })]);
    expect(library.rows('projects')).toEqual([]);
  });

  it('never queues what came from the computer', () => {
    seedSyncedProject();
    expect(library.hasPending()).toBe(false);
  });
});

describe('local changes on a project from the computer', () => {
  it('queues an insert with the parent named by uuid', () => {
    const project = seedSyncedProject();
    const row = library.create('project_diary', { project_id: project, entry_date: '2026-11-21', content: 'hi' });
    expect(library.pendingOperations()).toMatchObject([
      { kind: 'insert', entity: 'project_diary', uuid: row.uuid, fields: { project_id: 'p-1', content: 'hi' } },
    ]);
    expect(library.pendingOperations()[0].fields).not.toHaveProperty('id');
  });

  it('queues an update carrying only the columns that changed (#211)', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'Edited', deleted_at: null });
    expect(library.pendingOperations()[0].fields).toEqual({ name: 'Edited' });
  });

  it('queues nothing when an update changes no value', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'Review' });
    expect(library.hasPending()).toBe(false);
  });

  it('changes a column without queueing it when it is only a note of what was opened', () => {
    const project = seedSyncedProject();
    library.touch('projects', project, { last_opened_at: 'now' });
    expect(library.find('projects', project)?.last_opened_at).toBe('now');
    expect(library.hasPending()).toBe(false);
  });

  it('puts a deleted project in the trash locally and queues a delete with no fields', () => {
    const project = seedSyncedProject();
    library.remove('projects', project);
    expect(library.find('projects', project)?.deleted_at).toBe('2026-11-21T09:00:00.000Z');
    expect(library.pendingOperations()[0]).toMatchObject({ kind: 'delete', fields: null });
  });

  it('really removes a row of a table that has no trash', () => {
    const project = seedSyncedProject();
    const doc = library.create('project_documents', { project_id: project, title: 'Link' });
    library.remove('project_documents', doc.uuid);
    expect(library.rows('project_documents')).toEqual([]);
  });

  it('finds the project of a deep row, so an annotation on an article of the computer is queued too', () => {
    const project = seedSyncedProject();
    const article = library.create('articles', { project_id: project, title: 'A' });
    library.create('annotations', { article_id: article.uuid, content_markdown: 'note' });
    expect(library.pendingOperations()).toHaveLength(2);
  });
});

describe('own projects', () => {
  it('are never queued, nor are the rows inside them', () => {
    const own = library.createOwnProject('Ideas');
    const article = library.create('articles', { project_id: own.uuid, title: 'A' });
    library.update('articles', article.uuid, { title: 'B' });
    expect(library.hasPending()).toBe(false);
    expect(library.find('articles', article.uuid)?.title).toBe('B');
  });
});

describe('confirm and undo', () => {
  it('forgets a confirmed change and remembers its id to tell the computer', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'Edited' });
    const [op] = library.pendingOperations();
    library.confirm([op.opId]);
    expect(library.hasPending()).toBe(false);
    expect(library.takeProcessed()).toEqual([op.opId]);
  });

  it('removes a row the computer refused to insert', () => {
    const project = seedSyncedProject();
    const row = library.create('project_diary', { project_id: project, entry_date: 'd', content: 'x' });
    library.undo(library.pendingOperations().map((op) => op.opId));
    expect(library.find('project_diary', row.uuid)).toBeUndefined();
  });

  it('puts back the old values of a refused update', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'Edited' });
    library.undo(library.pendingOperations().map((op) => op.opId));
    expect(library.find('projects', project)?.name).toBe('Review');
  });

  it('brings back a refused delete, with its original id', () => {
    const project = seedSyncedProject();
    const doc = library.create('project_documents', { project_id: project, title: 'Link' });
    library.confirm(library.pendingOperations().map((op) => op.opId));
    library.remove('project_documents', doc.uuid);
    library.undo(library.pendingOperations().map((op) => op.opId));
    expect(library.find('project_documents', doc.uuid)?.id).toBe(doc.id);
  });

  it('undoes two refused changes to the same row back to the original, newest first', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'One' });
    library.update('projects', project, { name: 'Two' });
    library.undo(library.pendingOperations().map((op) => op.opId));
    expect(library.find('projects', project)?.name).toBe('Review');
  });

  it('keeps a later change to another column when the earlier one is refused', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'Refused' });
    library.update('projects', project, { created_at: 'Kept' });
    library.undo([library.pendingOperations()[0].opId]);
    expect(library.find('projects', project)).toMatchObject({ name: 'Review', created_at: 'Kept' });
  });

  it('keeps a later value of the same column when the earlier one is refused', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'One' });
    library.update('projects', project, { name: 'Two' });
    const [first, second] = library.pendingOperations();
    library.confirm([second.opId]);
    library.undo([first.opId]);
    expect(library.find('projects', project)?.name).toBe('Two');
  });

  it('keeps what was not refused', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'Kept' });
    library.create('project_diary', { project_id: project, entry_date: 'd', content: 'x' });
    const [keep, refuse] = library.pendingOperations();
    library.undo([refuse.opId]);
    expect(library.pendingOperations().map((op) => op.opId)).toEqual([keep.opId]);
    expect(library.find('projects', project)?.name).toBe('Kept');
  });
});

describe('a change from the computer to a row with a change waiting', () => {
  const fromComputer = (fields: { [column: string]: string }) =>
    library.applyRemote([remote({ entity: 'projects', uuid: 'p-1', kind: 'update', fields })]);

  it('keeps the waiting value on screen and takes the other columns (#211)', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'Phone' });
    fromComputer({ name: 'Review', created_at: 'From the computer' });
    expect(library.find('projects', project)).toMatchObject({ name: 'Phone', created_at: 'From the computer' });
  });

  it('goes back to the value of the computer when the waiting change is refused', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'Phone' });
    fromComputer({ name: 'Computer' });
    library.undo(library.pendingOperations().map((op) => op.opId));
    expect(library.find('projects', project)?.name).toBe('Computer');
  });

  it('keeps a row deleted here in the trash', () => {
    const project = seedSyncedProject();
    library.remove('projects', project);
    library.applyRemote([
      remote({ entity: 'projects', uuid: project, kind: 'update', fields: { name: 'x', deleted_at: null } }),
    ]);
    expect(library.find('projects', project)?.deleted_at).toBe('2026-11-21T09:00:00.000Z');
  });
});

describe('bookkeeping', () => {
  it('tells the storage after every change', () => {
    const before = changes;
    seedSyncedProject();
    library.update('projects', 'p-1', { name: 'x' });
    expect(changes).toBeGreaterThan(before + 1);
  });

  it('refuses to change a row it does not have, naming it', () => {
    expect(() => library.update('projects', 'nope', {})).toThrow('No projects row with uuid "nope"');
  });

  it('stops listing processed decisions once the computer has been told', () => {
    const project = seedSyncedProject();
    library.update('projects', project, { name: 'x' });
    library.confirm([library.pendingOperations()[0].opId]);
    library.forgetProcessed(library.takeProcessed());
    expect(library.takeProcessed()).toEqual([]);
  });

  it('keeps the cursor of the computer’s change log', () => {
    library.setCursor(42);
    expect(library.state.cursor).toBe(42);
  });
});

describe('confirming a diary page (issue #250)', () => {
  it('drops the other page of that project and day, and no other', () => {
    const page = (uuid: string, project_id: string, entry_date: string) =>
      remote({ entity: 'project_diary', uuid, fields: { project_id, entry_date, content: uuid } });
    seedSyncedProject();
    library.create('project_diary', { project_id: 'p-1', entry_date: '2026-11-21', content: 'phone' });
    library.applyRemote([
      page('same day', 'p-1', '2026-11-21'),
      page('other day', 'p-1', '2026-11-20'),
      page('other project', 'p-2', '2026-11-21'),
    ]);

    library.confirm(library.pendingOperations().map((operation) => operation.opId));

    expect(library.rows('project_diary').map((row) => row.content)).toEqual(['phone', 'other day', 'other project']);
  });

  it('keeps a page still waiting for its answer when an edit of the other one is accepted', () => {
    seedSyncedProject();
    const day = { project_id: 'p-1', entry_date: '2026-11-21' };
    library.create('project_diary', { ...day, content: 'phone' });
    library.applyRemote([remote({ entity: 'project_diary', uuid: 'd-1', fields: { ...day, content: 'computer' } })]);
    library.update('project_diary', 'd-1', { content: 'edited' });
    const edit = library.pendingOperations().find((operation) => operation.kind === 'update')!;

    library.confirm([edit.opId]);

    expect(library.rows('project_diary').map((row) => row.content)).toEqual(['phone', 'edited']);
  });
});

describe('what was undone (Arca 453)', () => {
  it('adds up over syncs, also in a copy saved before it was kept, until dismissed', () => {
    const notice = (id: string) => ({ id, sign: '~' as const, label: id, text: null, why: 'refused' as const });
    delete library.state.undone;

    library.undo([], () => [notice('a')]);
    library.undo([], () => [notice('b')]);
    expect(library.state.undone).toMatchObject([{ id: 'a' }, { id: 'b' }]);

    library.dismissUndone(['a']);
    expect(library.state.undone).toMatchObject([{ id: 'b' }]);
  });
});
