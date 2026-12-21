import { describe, it, expect } from 'vitest';
import { installAndroidBack, type BackButtonSource } from '../androidBack';

class FakeBackButton implements BackButtonSource {
  exits = 0;
  private listener: ((state: { canGoBack: boolean }) => void) | null = null;
  addListener(_event: 'backButton', listener: (state: { canGoBack: boolean }) => void): void {
    this.listener = listener;
  }
  exitApp(): void {
    this.exits += 1;
  }
  press(canGoBack: boolean): void {
    if (!this.listener) throw new Error('no backButton listener was installed');
    this.listener({ canGoBack });
  }
}

class FakeHistory {
  backs = 0;
  back(): void {
    this.backs += 1;
  }
}

describe('installAndroidBack', () => {
  it('goes back in the history when there is one, without leaving the app', () => {
    const button = new FakeBackButton();
    const history = new FakeHistory();
    installAndroidBack(button, history);

    button.press(true);

    expect(history.backs).toBe(1);
    expect(button.exits).toBe(0);
  });

  it('leaves the app only from the first screen', () => {
    const button = new FakeBackButton();
    const history = new FakeHistory();
    installAndroidBack(button, history);

    button.press(false);

    expect(button.exits).toBe(1);
    expect(history.backs).toBe(0);
  });
});
