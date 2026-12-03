import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import type { JsonValue } from '../protocol/JsonValue.js';
import type { Schema } from '../protocol/Schema.js';
import { address,identifier,positiveInteger } from '../protocol/validators/validationHelpers.js';
export class OperationContract<I extends JsonValue, O extends JsonValue> {
  constructor(readonly destination: string, readonly operation: string, readonly version: number,
    readonly input: Schema<I>, readonly output: Schema<O>) {
    if (typeof input?.parse !== 'function' || typeof output?.parse !== 'function') throw new ConfigurationError('Invalid operation schemas');
    address(destination); identifier(operation); positiveInteger(version, 'operation version'); Object.freeze(this);
  }
}
