/**
 * The part of the phone's workspace that screens listen to: it says when something changed, as at the end of a sync.
 *
 * @example const workspace = new FakeWorkspaceSignal(); workspace.announce();
 */
export class FakeWorkspaceSignal {
  private changes = 0;
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  changeCount = (): number => this.changes;

  status = (): null => null;

  announce(): void {
    this.changes += 1;
    for (const listener of this.listeners) listener();
  }
}
