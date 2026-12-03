import { exactKeys,jsonObject } from '../../protocol/validation.js';
import type { ModuleConfig } from '../ModuleConfig.js';

import { bad } from '../configurationHelpers.js';
const MODULES = ['auth','securityIssuer','balancer','queue','egress','sessionRegistry','redisGateway','databaseGateway','messageStore'] as const;
export class ModuleConfigValidator {
parse(value: unknown): ModuleConfig {
  const object = value === undefined ? {} : jsonObject(value, 'modules');
  exactKeys(object, [], MODULES);
  const result: Record<string, boolean> = {};
  for (const name of MODULES) {
    const enabled = Object.hasOwn(object, name) ? object[name] : false;
    if (typeof enabled !== 'boolean') bad('Module flags must be booleans');
    if (enabled) bad('Optional modules are not implemented in stages 0–1');
    result[name] = enabled;
  }
  return Object.freeze(result) as unknown as ModuleConfig;

}
}
