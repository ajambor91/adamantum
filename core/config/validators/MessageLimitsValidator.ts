import { MessageLimitBounds } from '../../protocol/constants/MessageLimitBounds.js';
import type { MessageLimits } from '../../protocol/MessageLimits.js';
import { DEFAULT_LIMITS } from '../../protocol/MessageLimits.js';
import { exactKeys,jsonObject,positiveInteger } from '../../protocol/validation.js';

import { bad } from '../configurationHelpers.js';
export class MessageLimitsValidator {
parse(value: unknown): MessageLimits {
  const object = value === undefined ? {} : jsonObject(value, 'limits');
  exactKeys(object, [], ['maxMessageBytes', 'maxJsonDepth', 'maxHops', 'maxLifetimeMs']);
  const result = {
    maxMessageBytes: positiveInteger(Object.hasOwn(object, 'maxMessageBytes') ? object.maxMessageBytes : DEFAULT_LIMITS.maxMessageBytes, 'maxMessageBytes'),
    maxJsonDepth: positiveInteger(Object.hasOwn(object, 'maxJsonDepth') ? object.maxJsonDepth : DEFAULT_LIMITS.maxJsonDepth, 'maxJsonDepth'),
    maxHops: positiveInteger(Object.hasOwn(object, 'maxHops') ? object.maxHops : DEFAULT_LIMITS.maxHops, 'maxHops'),
    maxLifetimeMs: positiveInteger(Object.hasOwn(object, 'maxLifetimeMs') ? object.maxLifetimeMs : DEFAULT_LIMITS.maxLifetimeMs, 'maxLifetimeMs'),
  };
  if (result.maxMessageBytes > MessageLimitBounds.maxMessageBytes || result.maxJsonDepth > MessageLimitBounds.maxJsonDepth ||
      result.maxHops > MessageLimitBounds.maxHops || result.maxLifetimeMs > MessageLimitBounds.maxLifetimeMs) {
    bad('Configured limits exceed the supported v1 bounds');
  }
  return Object.freeze(result);

}
}
