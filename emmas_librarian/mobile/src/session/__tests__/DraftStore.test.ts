import { describe, it, expect } from 'vitest';
import { MemoryDraftStore, StorageDraftStore, draftKey } from '../DraftStore';

class FakeStorage {
  items = new Map<string, string>();
  failing = false;
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failing) throw new Error('QuotaExceededError');
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    if (this.failing) throw new Error('SecurityError');
    this.items.delete(key);
  }
}

describe('StorageDraftStore', () => {
  it('gives back what it wrote and forgets what it removed', () => {
    const store = new StorageDraftStore(new FakeStorage());
    store.write('k', { text: 'a', base: 'b' });
    expect(store.read('k')).toEqual({ text: 'a', base: 'b' });
    store.remove('k');
    expect(store.read('k')).toBeNull();
  });

  it('reads damaged or foreign values as no draft', () => {
    const storage = new FakeStorage();
    storage.items.set('bad', '{not json');
    storage.items.set('shape', JSON.stringify({ text: 3 }));
    const store = new StorageDraftStore(storage);
    expect(store.read('bad')).toBeNull();
    expect(store.read('shape')).toBeNull();
  });

  it('survives a storage that refuses to write or remove', () => {
    const storage = new FakeStorage();
    storage.failing = true;
    const store = new StorageDraftStore(storage);
    expect(() => store.write('k', { text: 'a', base: '' })).not.toThrow();
    expect(() => store.remove('k')).not.toThrow();
  });
});

describe('MemoryDraftStore and draftKey', () => {
  it('keeps one draft per key', () => {
    const store = new MemoryDraftStore();
    store.write('a', { text: '1', base: '' });
    expect(store.read('b')).toBeNull();
  });

  it('separates libraries, projects and pages', () => {
    const keys = new Set([
      draftKey('local', 1, '2026-12-21'),
      draftKey('desktop', 1, '2026-12-21'),
      draftKey('local', 2, '2026-12-21'),
      draftKey('local', 1, '2026-12-20'),
    ]);
    expect(keys.size).toBe(4);
  });
});
