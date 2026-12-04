import type { ComponentConfig } from '../ComponentConfig.js';

import { bad } from '../configurationHelpers.js';
export class ComponentGraphValidator {
parse(components: readonly ComponentConfig[]): void {
  const declared = new Map(components.map((entry) => [entry.identity, entry]));
  const visited = new Set<string>();
  const active = new Set<string>();
  const visit = (identity: string): void => {
    if (active.has(identity)) bad('Cyclic component dependencies');
    if (visited.has(identity)) return;
    active.add(identity);
    for (const dependency of declared.get(identity)?.dependencies ?? []) {
      // Other dependency IDs identify adapters, whose objects are supplied by Env.
      if (declared.has(dependency)) visit(dependency);
    }
    active.delete(identity);
    visited.add(identity);
  };
  for (const entry of components) visit(entry.identity);

}
}
