import { describe, expect, it } from 'vitest';
import type { RowFields } from '../../../../core/sync/operations';
import type { LocalRow, OutboxEntry } from '../libraryState';
import { forgetRemovedRow, laterChanges, rowRemovedHere, undoUpdate } from '../pendingUndo';

const ENTITY = 'project_documents';
const row = (title: string, uuid = 'link'): LocalRow => ({ id: 1, uuid, title, url: 'u' });

function change(opId: string, kind: 'update' | 'delete', fields: RowFields | null, before: LocalRow): OutboxEntry {
  const operation = {
    opId,
    deviceId: 'phone',
    entity: ENTITY,
    uuid: before.uuid,
    kind,
    fields,
    changedAt: 't',
  } as const;
  return { operation, undo: { action: 'restore', entity: ENTITY, row: before } };
}

const rename = (opId: string, from: string, to: string) => change(opId, 'update', { title: to }, row(from));
const goesBackTo = ({ undo }: OutboxEntry) => (undo.action === 'restore' ? undo.row.title : null);

describe('laterChanges', () => {
  it('gives the later changes of the same row, without those already answered', () => {
    const first = rename('1', 'O', 'A');
    const waiting = rename('4', 'B', 'C');
    const other = change('3', 'delete', null, row('X', 'other'));

    expect(laterChanges([first, rename('2', 'A', 'B'), other, waiting], first, ['1', '2'])).toEqual([waiting]);
  });
});

describe('undoUpdate', () => {
  it('puts the row back when nothing was written after', () => {
    const current = row('A');

    undoUpdate(rename('1', 'O', 'A'), [], current);

    expect(current.title).toBe('O');
  });

  it('changes what the next writer goes back to, and neither the row nor the ones after it', () => {
    const [second, third] = [rename('2', 'A', 'B'), rename('3', 'B', 'A')];
    const current = row('A');

    undoUpdate(rename('1', 'O', 'A'), [second, third], current);

    expect([goesBackTo(second), goesBackTo(third), current.title]).toEqual(['O', 'B', 'A']);
  });

  it('changes what a removal brings back, with the row already gone', () => {
    const removal = change('2', 'delete', null, row('A'));

    undoUpdate(rename('1', 'O', 'A'), [removal], undefined);

    expect(goesBackTo(removal)).toBe('O');
  });
});

describe('forgetRemovedRow', () => {
  it('leaves nothing for a refused removal to bring back, only in that row', () => {
    const [removal, other] = [change('1', 'delete', null, row('A')), change('2', 'delete', null, row('X', 'other'))];

    forgetRemovedRow([removal, other], ENTITY, 'link');

    expect(removal.undo).toEqual({ action: 'remove', entity: ENTITY, uuid: 'link' });
    expect(goesBackTo(other)).toBe('X');
  });
});

describe('rowRemovedHere', () => {
  it('gives a copy of the row whose removal waits', () => {
    const removal = change('1', 'delete', null, row('A'));

    const found = rowRemovedHere([removal], ENTITY, 'link');

    expect(found).toEqual(row('A'));
    found!.title = 'changed';
    expect(goesBackTo(removal)).toBe('A');
  });

  it.each([
    ['only edited', [rename('1', 'O', 'A')]],
    ['another one', [change('1', 'delete', null, row('X', 'other'))]],
  ])('gives nothing when the row was %s', (_label, outbox) => {
    expect(rowRemovedHere(outbox, ENTITY, 'link')).toBeUndefined();
  });
});
