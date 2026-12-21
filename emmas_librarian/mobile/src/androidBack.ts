/** What the app needs from the Capacitor App plugin; a named port so tests need no Android. */
export interface BackButtonSource {
  addListener(event: 'backButton', listener: (state: { canGoBack: boolean }) => void): unknown;
  exitApp(): unknown;
}

/**
 * Makes the Android back button walk the app's history (closing an open sheet, leaving a screen) and leave
 * the app only from the first screen. Without a listener Capacitor finishes the activity on every press,
 * even with history behind it.
 *
 * Usage: `installAndroidBack(App, window.history)` once at start, in the native app only.
 */
export function installAndroidBack(source: BackButtonSource, browserHistory: Pick<History, 'back'>): void {
  source.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) browserHistory.back();
    else source.exitApp();
  });
}
