import { FrameworkError } from '../protocol/FrameworkError.js';
import { exactKeys, identifier, jsonObject } from '../protocol/validation.js';
import { DependencyProviderKind } from './DependencyDefinition.js';
import type { DependencyDefinition } from './DependencyDefinition.js';
export class DependencyManifestValidator {
  parse(value: unknown): Readonly<Record<string, DependencyDefinition>> {
    const entries = jsonObject(value, 'operation dependencies');
    const result: Record<string, DependencyDefinition> = {};
    for (const [alias, input] of Object.entries(entries)) {
      identifier(alias, 'dependency alias');
      const d = jsonObject(input, 'dependency definition');
      exactKeys(d, ['contract', 'provider', 'binding', 'allowedOperations'], ['capabilities']);
      if (d.provider !== DependencyProviderKind.Local && d.provider !== DependencyProviderKind.Factory) throw new FrameworkError('CONFIGURATION_ERROR', 'Unsupported dependency provider');
      if (!Array.isArray(d.allowedOperations) || d.allowedOperations.some((op: unknown) => typeof op !== 'string')) throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid allowed dependency operations');
      const operations = d.allowedOperations.map((op: unknown) => identifier(op, 'dependency operation'));
      if (new Set(operations).size !== operations.length) throw new FrameworkError('CONFIGURATION_ERROR', 'Duplicate dependency operation');
      const caps = jsonObject(d.capabilities ?? {}, 'capabilities');
      if (Object.values(caps).some(v => typeof v !== 'boolean')) throw new FrameworkError('CONFIGURATION_ERROR', 'Invalid dependency capabilities');
      result[alias] = Object.freeze({ contract: identifier(d.contract), provider: d.provider, binding: identifier(d.binding),
        allowedOperations: Object.freeze(operations), capabilities: Object.freeze({ ...caps }) as Readonly<Record<string, boolean>> });
    }
    return Object.freeze(result);
  }
}
