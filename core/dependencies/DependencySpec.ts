import type { DependencyToken } from './DependencyToken.js';
export type DependencySpec = Readonly<Record<string, DependencyToken<unknown>>>;
export type ResolvedDependencies<D extends DependencySpec> = {
  readonly [K in keyof D]: D[K] extends DependencyToken<infer T> ? T : never;
};
