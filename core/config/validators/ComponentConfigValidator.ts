import { exactKeys,identifier,jsonObject } from '../../protocol/validation.js';
import type { ComponentConfig } from '../ComponentConfig.js';

import { strings } from '../configurationHelpers.js';
export class ComponentConfigValidator {
parse(value: unknown): ComponentConfig {
  const object = jsonObject(value, 'component');
  exactKeys(object, ['identity', 'dependencies'], ['outbound']);
  return Object.freeze({
    identity: identifier(object.identity, 'component identity'),
    ...(object.outbound === undefined ? {} : { outbound: strings(object.outbound, 'outbound target') }),
    dependencies: strings(object.dependencies, 'dependency'),
  });

}
}
