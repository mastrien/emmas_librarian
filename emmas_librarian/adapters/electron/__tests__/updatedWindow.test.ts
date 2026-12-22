import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WatchedPage } from '../firstWindowWatch';
import type { UpdateStateRecord } from '../services/UpdateTypes';
import { openWindowAfterUpdate, type UpdatedWindowDeps } from '../updatedWindow';

/** A window's page driven by the test: it emits the events Electron would and says whether it drew anything. */
class FakePage implements WatchedPage {
  public hasContent = true;
  private readonly listeners = new Map<string, ((...args: unknown[]) => void)[]>();

  public on(event: string, listener: (...args: unknown[]) => void): void {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
  }

  public emit(event: string, ...args: unknown[]): void {
    this.listeners.get(event)?.forEach((listener) => listener({}, ...args));
  }

  public async executeJavaScript(): Promise<unknown> {
    return this.hasContent;
  }
}

class FakeRecovery {
  public failures: { error: string; state?: UpdateStateRecord | null }[] = [];

  public handleWindowFailure(error: string, state?: UpdateStateRecord | null): void {
    this.failures.push({ error, state });
  }
}

class FakeStateFile {
  public saved: UpdateStateRecord[] = [];

  public saveUpdateState(state: UpdateStateRecord): void {
    this.saved.push(state);
  }
}

const verified: UpdateStateRecord = { status: 'verified', fromVersion: '1.4.0', targetVersion: '1.5.0' };
const windowFailed: UpdateStateRecord = { ...verified, status: 'failed', error: '[ERR_UPDATE_WINDOW] blank' };
const CRASH = { reason: 'crashed', exitCode: 5 };

describe('openWindowAfterUpdate', () => {
  let page: FakePage;
  let recovery: FakeRecovery;
  let file: FakeStateFile;
  let deps: UpdatedWindowDeps;

  beforeEach(() => {
    vi.useFakeTimers();
    page = new FakePage();
    recovery = new FakeRecovery();
    file = new FakeStateFile();
    deps = { safety: file, recovery, logError: () => undefined };
  });

  afterEach(() => vi.useRealTimers());

  const openUpdated = (state = verified, needed = true) =>
    openWindowAfterUpdate({ needed, passed: true, state }, () => page, deps);

  it.each([
    [
      'does not load',
      () => page.emit('did-fail-load', -6, 'ERR_FILE_NOT_FOUND', 'file:///x', true),
      'ERR_FILE_NOT_FOUND',
    ],
    ['loses its process', () => page.emit('render-process-gone', CRASH), 'crashed'],
  ])('offers the recovery options when the window %s', (_name, fail, reason) => {
    openUpdated();

    fail();

    expect(recovery.failures).toHaveLength(1);
    expect(recovery.failures[0].error).toContain(reason);
    expect(file.saved).toEqual([{ ...verified, status: 'failed', error: recovery.failures[0].error }]);
  });

  it('offers them when the page loads but stays blank', async () => {
    page.hasContent = false;
    openUpdated();

    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(29_000);
    expect(recovery.failures).toEqual([]);
    await vi.advanceTimersByTimeAsync(2_000);

    expect(recovery.failures[0].error).toContain('stayed blank');
  });

  it('offers them when the window cannot even be created', () => {
    const open = () => {
      throw new Error('no display');
    };

    openWindowAfterUpdate({ needed: true, passed: true, state: verified }, open, deps);

    expect(recovery.failures[0].error).toContain('no display');
  });

  it('asks once, however many things go wrong', () => {
    openUpdated();

    page.emit('did-fail-load', -6, 'ERR_FILE_NOT_FOUND', 'file:///x', true);
    page.emit('render-process-gone', CRASH);

    expect(recovery.failures).toHaveLength(1);
  });

  it.each([
    ['a frame inside the page fails', () => page.emit('did-fail-load', -6, 'ERR_FAILED', 'https://x', false)],
    ['the load was replaced by another', () => page.emit('did-fail-load', -3, 'ERR_ABORTED', 'file:///x', true)],
    ['the process ends normally', () => page.emit('render-process-gone', { reason: 'clean-exit', exitCode: 0 })],
  ])('says nothing when %s', (_name, happen) => {
    openUpdated();

    happen();

    expect(recovery.failures).toEqual([]);
  });

  it('says nothing when the person closes the window before it finishes', () => {
    openUpdated();

    page.emit('destroyed');
    page.emit('render-process-gone', { reason: 'killed', exitCode: 1 });

    expect(recovery.failures).toEqual([]);
  });

  it('leaves a window that worked alone, even if it crashes later', async () => {
    openUpdated();

    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(0);
    page.emit('render-process-gone', CRASH);

    expect(recovery.failures).toEqual([]);
    expect(file.saved).toEqual([]);
  });

  it('keeps watching on the next start after a window failure, and verifies the update once the window works', async () => {
    openUpdated(windowFailed, false);

    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(0);

    expect(file.saved).toEqual([{ ...windowFailed, status: 'verified', error: undefined }]);
  });

  it.each([
    ['there was no update', null],
    ['the update was verified in an earlier start', verified],
    ['the data was already put back', { ...windowFailed, rolledBack: true }],
  ])('does not offer them when %s', (_name, state) => {
    openWindowAfterUpdate({ needed: false, passed: true, state }, () => page, deps);

    page.emit('render-process-gone', CRASH);

    expect(recovery.failures).toEqual([]);
  });

  it('lets a failure to create the window reach the caller when no update is involved', () => {
    const open = () => {
      throw new Error('no display');
    };

    expect(() => openWindowAfterUpdate({ needed: false, passed: true, state: null }, open, deps)).toThrow('no display');
  });
});
