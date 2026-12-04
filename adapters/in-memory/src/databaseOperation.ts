import type { JsonValue,MessageLimits,Schema } from '@adamantum/core';
import { DEFAULT_LIMITS,ErrorCode,FrameworkError,parseJson } from '@adamantum/core';

export interface FakeDatabaseOperation {
  execute(parameters: JsonValue): Promise<JsonValue>;
}

/** Keep schema parsing inside the registered operation while preserving handler types. */
export function databaseOperation<I extends JsonValue, O extends JsonValue>(definition: {
  readonly input: Schema<I>;
  readonly output: Schema<O>;
  readonly handler: (input: I) => O | Promise<O>;
}, limits: MessageLimits = DEFAULT_LIMITS): FakeDatabaseOperation {
  if (typeof definition?.input?.parse !== 'function' || typeof definition?.output?.parse !== 'function'
    || typeof definition?.handler !== 'function') {
    throw new FrameworkError(ErrorCode.CONFIGURATION_ERROR, 'Invalid database operation definition');
  }
  const snapshot = Object.freeze({ ...limits });
  parseJson(null, snapshot);
  const parseInput = definition.input.parse.bind(definition.input);
  const parseOutput = definition.output.parse.bind(definition.output);
  const invoke = definition.handler;
  return Object.freeze({
    async execute(parameters: JsonValue): Promise<JsonValue> {
      const input = parseJson(parseInput(parseJson(parameters, snapshot)), snapshot) as I;
      const result = await invoke(input);
      return parseJson(parseOutput(parseJson(result, snapshot)), snapshot);
    },
  });
}
