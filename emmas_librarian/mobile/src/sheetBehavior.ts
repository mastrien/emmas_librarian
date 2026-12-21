import { useEffect, useRef, type RefObject } from 'react';

/** What a sheet puts on the browser history so that the Android back button closes it instead of the screen. */
const GUARD = 'sheetGuard';

/**
 * The state of that one history entry, kept here and not read back from `history.state`: the router may replace the
 * entry's state while a sheet is open (the PDF writes its page in the address), and the entry must still be taken back.
 */
const closers = new Set<() => void>();
const waiting: (() => void)[] = [];
let guardPushed = false;
let backPending = false;
let listening = false;

const pushGuard = (): void => {
  window.history.pushState({ ...(window.history.state as object | null), [GUARD]: true }, '');
  guardPushed = true;
};

const runWaiting = (): void => {
  for (const action of waiting.splice(0)) action();
};

/** True while a sheet is open; screens leave the address alone meanwhile, so the entry stays the sheet's. */
export const sheetsOpen = (): boolean => closers.size > 0;

/** Back pressed with a sheet open closes it; the pop we asked for ourselves ends the wait for the entry to go. */
function onPopState(): void {
  if (backPending) {
    backPending = false;
    guardPushed = false;
    if (closers.size > 0) pushGuard();
    else runWaiting();
    return;
  }
  if (!guardPushed) return;
  guardPushed = false;
  for (const close of [...closers]) close();
}

/** Once no sheet is open: takes back the entry the sheets added; the waiting actions run when it is gone. */
function settleHistory(): void {
  if (closers.size > 0 || backPending) return;
  if (!guardPushed) return runWaiting();
  backPending = true;
  window.history.back();
}

/**
 * Runs `action` after the sheets are closed and their history entry is gone. A choice that changes the address
 * (`replace`) while the entry is still there would overwrite it, and the next back press would stay on the screen.
 *
 * @example afterSheetsClose(() => go(page)); closeSheet();
 */
export function afterSheetsClose(action: () => void): void {
  if (closers.size === 0 && !guardPushed && !backPending) return action();
  waiting.push(action);
}

/** Keeps the latest function without making an effect depend on it. */
function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

/**
 * Makes the Android back button (and the browser's) close the open sheet and nothing else. One history entry is
 * added while any sheet is open, with the router's own state copied so it sees no navigation; it is taken back
 * when the sheet closes another way, in a later turn so that React running the effect twice (StrictMode) does
 * not leave a stray entry, and a sheet opened while the entry is still going waits for it (#12 of the Arca decisions).
 *
 * @example useBackToClose(onClose);
 */
export function useBackToClose(onClose: () => void): void {
  const latest = useLatest(onClose);
  useEffect(() => {
    if (!listening) window.addEventListener('popstate', onPopState);
    listening = true;
    const close = () => latest.current?.();
    closers.add(close);
    if (!guardPushed && !backPending) pushGuard();
    return () => {
      closers.delete(close);
      setTimeout(settleHistory, 0);
    };
  }, [latest]);
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled])';

/** Where Tab goes from `current` inside `box`, wrapping at both ends; null leaves it to the browser. */
function nextFocus(box: HTMLElement, current: Element | null, backwards: boolean): HTMLElement | null {
  const controls = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const edge = backwards ? controls[0] : controls[controls.length - 1];
  const outside = current === null || !box.contains(current) || current === box;
  if (outside) return backwards ? controls[controls.length - 1] : controls[0];
  return current === edge ? (backwards ? controls[controls.length - 1] : controls[0]) : null;
}

/**
 * Focus goes into the sheet when it opens, stays inside while it is open (Tab wraps), Escape closes it, and
 * the focus returns to what opened it.
 *
 * @example useDialogFocus(dialogRef, onClose);
 */
export function useDialogFocus(box: RefObject<HTMLElement | null>, onClose: () => void): void {
  const latest = useLatest(onClose);
  useEffect(() => {
    const opener = document.activeElement;
    box.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return latest.current?.();
      if (event.key !== 'Tab' || !box.current) return;
      const target = nextFocus(box.current, document.activeElement, event.shiftKey);
      if (!target) return;
      event.preventDefault();
      target.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [box, latest]);
}
