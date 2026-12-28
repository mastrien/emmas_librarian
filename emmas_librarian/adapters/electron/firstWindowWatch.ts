/** The part of a window's WebContents the watch listens to, so tests can stand in for it with a named fake. */
export interface WatchedPage {
  on(event: string, listener: (...args: unknown[]) => void): unknown;
  executeJavaScript(code: string): Promise<unknown>;
}

export interface FirstWindowOutcome {
  onBroken: (reason: string) => void;
  onHealthy: () => void;
}

// The interface draws its first screen in a couple of seconds; a slow disk or an antivirus can stretch that.
const BLANK_AFTER_MS = 30_000;
// Longer than for a blank page: the first start after an install also reads every file for the first time.
const LOADED_WITHIN_MS = 60_000;
const POLL_MS = 500;
const HAS_CONTENT = "(document.getElementById('root')?.childElementCount ?? 0) > 0";
// A load replaced by another one (a reload) is reported as this error; the page is not broken.
const ERR_ABORTED = -3;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function drewSomething(page: WatchedPage): Promise<boolean> {
  for (let waited = 0; waited < BLANK_AFTER_MS; waited += POLL_MS) {
    const tick = wait(POLL_MS).then(() => false);
    // The page may be going away while it is asked; the events say so better than this rejection.
    const answer = page.executeJavaScript(HAS_CONTENT).catch(() => false);
    // A page stuck in a loop never answers, so no question outlives its turn.
    if (await Promise.race([answer, tick])) return true;
    await tick;
  }
  return false;
}

// A page stuck while it loads reports neither success nor failure, so nothing else would ever speak up.
function reportStuckLoad(page: WatchedPage, broken: (reason: string) => void): void {
  const seconds = LOADED_WITHIN_MS / 1000;
  const deadline = setTimeout(() => broken(`The page did not finish loading in ${seconds} s.`), LOADED_WITHIN_MS);
  page.on('did-finish-load', () => clearTimeout(deadline));
  page.on('destroyed', () => clearTimeout(deadline));
}

/**
 * Follows a window until it shows something or fails to, and tells which of the two, once. A window is only shown
 * after it loads, so without this a version whose interface does not load looks like an app that never opens (#21).
 *
 * Usage:
 *   watchFirstWindow(window.webContents, { onBroken: (reason) => recover(reason), onHealthy: () => undefined });
 */
export function watchFirstWindow(page: WatchedPage, outcome: FirstWindowOutcome): void {
  let settled = false;
  const settle = (report: () => void) => {
    if (settled) return;
    settled = true;
    report();
  };
  const broken = (reason: string) => settle(() => outcome.onBroken(reason));

  reportStuckLoad(page, broken);
  page.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
    if (isMainFrame && code !== ERR_ABORTED) broken(`The page "${url}" did not load: ${description} (${code}).`);
  });
  page.on('render-process-gone', (_event, details) => {
    const { reason, exitCode } = details as { reason: string; exitCode: number };
    if (reason !== 'clean-exit') broken(`The window's process ended: ${reason} (${exitCode}).`);
  });
  // Closed by the person before it finished: not a failure.
  page.on('destroyed', () => settle(() => undefined));
  page.on('did-finish-load', () => {
    void drewSomething(page).then((drew) =>
      drew ? settle(outcome.onHealthy) : broken(`The page loaded but stayed blank for ${BLANK_AFTER_MS / 1000} s.`),
    );
  });
}
