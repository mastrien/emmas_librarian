import { describe, it, expect } from 'vitest';
import type { Project } from '../../../../src/types';
import { agoLabel } from '../agoLabel';
import { currentProjectId, rememberProject } from '../lastProject';

class MapMemory {
  private values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

const project = (id: number): Project => ({ id, name: `P${id}`, created_at: '2026-01-01' });

describe('agoLabel', () => {
  const now = new Date('2026-11-21T12:00:00.000Z');

  it.each([
    ['2026-11-21T11:59:30.000Z', 'agora'],
    ['2026-11-21T11:58:00.000Z', 'há 2 min'],
    ['2026-11-21T09:00:00.000Z', 'há 3 h'],
  ])('says %s as "%s"', (iso, label) => {
    expect(agoLabel(iso, now)).toBe(label);
  });

  it('gives the date for something older than a day', () => {
    expect(agoLabel('2026-11-10T12:00:00.000Z', now)).toBe('em 10/11/2026');
  });
});

describe('currentProjectId', () => {
  it('opens the last project seen', () => {
    const memory = new MapMemory();
    rememberProject(2, memory);

    expect(currentProjectId([project(1), project(2)], memory)).toBe(2);
  });

  it('opens the first one when the remembered project is gone', () => {
    const memory = new MapMemory();
    rememberProject(9, memory);

    expect(currentProjectId([project(3), project(4)], memory)).toBe(3);
  });

  it('has none without projects', () => {
    expect(currentProjectId([], new MapMemory())).toBeNull();
  });
});
