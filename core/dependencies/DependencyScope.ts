export class DependencyScope {
  #active = true;
  #closing: Promise<void> | undefined;
  readonly #cleanup: (() => void | Promise<void>)[] = [];
  get active(): boolean { return this.#active; }
  add(dispose: (() => void | Promise<void>) | undefined): void { if (dispose) this.#cleanup.push(dispose); }
  close(): Promise<void> {
    if (this.#closing) return this.#closing;
    this.#active = false;
    const cleanup = this.#cleanup.splice(0).reverse();
    this.#closing = this.release(cleanup);
    return this.#closing;
  }
  private async release(cleanup: readonly (() => void | Promise<void>)[]): Promise<void> {
    let failed = false;
    for (const dispose of cleanup) { try { await dispose(); } catch { failed = true; } }
    if (failed) throw new Error('Dependency cleanup failed');
  }
}
