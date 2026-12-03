import type { JsonValue } from '../protocol/JsonValue.js';
import type { OperationContract } from './OperationContract.js';
export class OperationClient<I extends JsonValue, O extends JsonValue> {
  readonly #invoke: (input: I) => Promise<O>;
  constructor(readonly contract: OperationContract<I, O>, invoke: (input: I) => Promise<O>) { this.#invoke = invoke; Object.freeze(this); }
  request(input: I): Promise<O> { return this.#invoke(input); }
}
