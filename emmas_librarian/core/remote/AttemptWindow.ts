/**
 * Counts what one address did in the last stretch of time, so a route can make an address wait.
 *
 * Usage:
 *   const failures = new AttemptWindow(60_000, Date.now);
 *   failures.note('192.168.0.20');
 *   if (failures.count('192.168.0.20') >= 10) refuse();
 */
export class AttemptWindow {
  private readonly times = new Map<string, number[]>();

  constructor(
    private readonly windowMs: number,
    private readonly now: () => number,
  ) {}

  public count(address: string): number {
    const since = this.now() - this.windowMs;
    const recent = (this.times.get(address) ?? []).filter((at) => at > since);
    if (recent.length === 0) this.times.delete(address);
    else this.times.set(address, recent);
    return recent.length;
  }

  public note(address: string): void {
    this.count(address);
    this.times.set(address, [...(this.times.get(address) ?? []), this.now()]);
  }
}
