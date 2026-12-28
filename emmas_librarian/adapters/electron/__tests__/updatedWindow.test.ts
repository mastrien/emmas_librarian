import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WatchedPage } from '../firstWindowWatch';
import type { UpdateStateRecord } from '../services/UpdateTypes';
import { openWindowAfterUpdate, type UpdatedWindowDeps } from '../updatedWindow';

/** A window's page driven by the test: it emits the events Electron would and says whether it drew anything. */
class FakePage implements WatchedPage {
  public hasContent = true;
  /** A page stuck in a loop never answers. */
  public frozen = false;
  private readonly listeners = new Map<string, ((...args: unknown[]) => void)[]>();

  public on(event: string, listener: (...args: unknown[]) => void): void {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
  }

  public emit(event: string, ...args: unknown[]): void {
    this.listeners.get(event)?.forEach((listener) => listener({}, ...args));
  }

  public executeJavaScript(): Promise<unknown> {
    return this.frozen ? new Promise(() => undefined) : Promise.resolve(this.hasContent);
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
  public diskFull = false;

  public saveUpdateState(state: UpdateStateRecord): void {
    if (this.diskFull) throw new Error('ENOSPC');
    // Through JSON, as the file is: a cleared field is gone.
    this.saved.push(JSON.parse(JSON.stringify(state)));
  }

  public last(): UpdateStateRecord | undefined {
    return this.saved.at(-1);
  }
}

const verified: UpdateStateRecord = { status: 'verified', fromVersion: '1.4.0', targetVersion: '1.5.0' };
const pending: UpdateStateRecord = { ...verified, windowPending: true };
const windowFailed: UpdateStateRecord = { ...pending, status: 'failed', error: '[ERR_UPDATE_WINDOW] blank' };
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
    deps = { runningVersion: '1.5.0', safety: file, recovery, logError: () => undefined };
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
    expect(file.last()).toEqual({ ...pending, status: 'failed', error: recovery.failures[0].error });
  });

  it.each([
    ['stays blank', { hasContent: false }],
    ['is stuck and never answers', { frozen: true }],
  ])('offers them when the page loads but %s', async (_name, condition) => {
    Object.assign(page, condition);
    openUpdated();

    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(29_000);
    expect(recovery.failures).toEqual([]);
    await vi.advanceTimersByTimeAsync(2_000);

    expect(recovery.failures[0].error).toContain('stayed blank');
  });

  it('offers them when the page never finishes loading', async () => {
    openUpdated();

    await vi.advanceTimersByTimeAsync(59_000);
    expect(recovery.failures).toEqual([]);
    await vi.advanceTimersByTimeAsync(2_000);

    expect(recovery.failures[0].error).toContain('did not finish loading in 60 s');
    expect(file.last()).toMatchObject({ status: 'failed', windowPending: true });
  });

  it('gives a page that loads late its full time to draw', async () => {
    page.hasContent = false;
    openUpdated();
    await vi.advanceTimersByTimeAsync(55_000);
    page.emit('did-finish-load');

    await vi.advanceTimersByTimeAsync(20_000);
    page.hasContent = true;
    await vi.advanceTimersByTimeAsync(1_000);

    expect(recovery.failures).toEqual([]);
    expect(file.last()).toEqual(verified);
  });

  it('says nothing when the window is closed while it still loads', async () => {
    openUpdated();

    page.emit('destroyed');
    await vi.advanceTimersByTimeAsync(120_000);

    expect(recovery.failures).toEqual([]);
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

  it('says nothing when the person closes a blank window early, and keeps watching on the next start', async () => {
    page.hasContent = false;
    openUpdated();
    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(10_000);
    page.emit('destroyed');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(recovery.failures).toEqual([]);

    page = new FakePage();
    page.hasContent = false;
    openUpdated(file.last(), false);
    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(31_000);

    expect(recovery.failures).toHaveLength(1);
  });

  it('offers them even when the state cannot be written', () => {
    file.diskFull = true;
    openUpdated();

    page.emit('render-process-gone', CRASH);

    expect(recovery.failures).toHaveLength(1);
  });

  it('leaves a window that worked alone, even if it crashes later', async () => {
    openUpdated();

    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(0);
    page.emit('render-process-gone', CRASH);

    expect(recovery.failures).toEqual([]);
    expect(file.last()).toEqual(verified);
  });

  it('keeps watching on the next start after a window failure, and verifies the update once the window works', async () => {
    openUpdated(windowFailed, false);

    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(0);

    expect(file.last()).toEqual(verified);
  });

  it('keeps watching after the data was put back, and leaves that recorded when the window works', async () => {
    openUpdated({ ...windowFailed, rolledBack: true }, false);

    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(0);

    expect(file.last()).toEqual({ ...verified, status: 'failed', error: windowFailed.error, rolledBack: true });
  });

  it.each([
    ['the previous version', '1.4.0'],
    ['a later version', '1.5.1'],
  ])('leaves the failed update recorded when %s is installed by hand and opens', async (_name, runningVersion) => {
    deps.runningVersion = runningVersion;
    openUpdated(windowFailed, false);

    page.emit('did-finish-load');
    await vi.advanceTimersByTimeAsync(0);
    page.emit('render-process-gone', CRASH);

    expect(file.saved).toEqual([]);
    expect(recovery.failures).toEqual([]);
  });

  it.each([
    ['there was no update', null],
    ['the update was verified in an earlier start', verified],
  ])('does not offer them when %s', (_name, state) => {
    openWindowAfterUpdate({ needed: false, passed: true, state }, () => page, deps);

    page.emit('render-process-gone', CRASH);

    expect(recovery.failures).toEqual([]);
    expect(file.saved).toEqual([]);
  });

  it('lets a failure to create the window reach the caller when no update is involved', () => {
    const open = () => {
      throw new Error('no display');
    };

    expect(() => openWindowAfterUpdate({ needed: false, passed: true, state: null }, open, deps)).toThrow('no display');
  });
});
