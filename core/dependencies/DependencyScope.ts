export class DependencyScope {
  #active = true;
  readonly #cleanup: (() => void | Promise<void>)[] = [];
  get active(): boolean { return this.#active; }
  add(dispose: (() => void | Promise<void>) | undefined): void { if (dispose) this.#cleanup.push(dispose); }
  async close(): Promise<void> {
    if (!this.#active) return;
    this.#active = false;
    let failed = false;
    for (const cleanup of this.#cleanup.reverse()) { try { await cleanup(); } catch { failed = true; } }
    if (failed) throw new Error('Dependency cleanup failed');
  }
}
