import { describe, expect, it } from 'vitest';
import { LocalLibrary } from '../LocalLibrary';
import { emptyState } from '../libraryState';

const clock = { now: () => '2026-11-21T09:00:00.000Z', newUuid: () => 'phone-1' };
const page = (id: number, date: string, content: string) => ({
  id,
  uuid: `u${id}`,
  project_id: 'p',
  entry_date: date,
  content,
});

describe('a phone that already holds two pages for the same day (#249 review)', () => {
  it('keeps the last one to arrive, and the pages of other days', () => {
    const state = emptyState('phone');
    state.rows.project_diary = [
      page(1, '2026-11-21', 'velha'),
      page(2, '2026-11-20', 'ontem'),
      page(3, '2026-11-21', 'nova'),
    ];

    const library = new LocalLibrary(state, clock);

    expect(library.rows('project_diary').map((row) => row.content)).toEqual(['ontem', 'nova']);
  });
});
