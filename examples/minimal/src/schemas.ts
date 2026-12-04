import type { JsonValue,Schema } from '@adamantum/core';
import { ErrorCode,FrameworkError,parseJson } from '@adamantum/core';

type RecordId = { readonly id: string };

export type RecordData = { readonly id: string; readonly value: string };

function object(value: unknown, keys: readonly string[]): Readonly<Record<string, JsonValue>> {
  const parsed = parseJson(value);
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new FrameworkError(ErrorCode.VALIDATION_ERROR, 'Expected an object');
  }
  const record = parsed as Readonly<Record<string, JsonValue>>;
  if (Object.keys(record).length !== keys.length || keys.some((key) => !(key in record))) {
    throw new FrameworkError(ErrorCode.VALIDATION_ERROR, 'Unexpected record fields');
  }
  return record;
}

export const recordIdSchema: Schema<RecordId> = {
  parse(value) {
    const record = object(value, ['id']);
    if (typeof record.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(record.id)) {
      throw new FrameworkError(ErrorCode.VALIDATION_ERROR, 'Invalid record ID');
    }
    return { id: record.id };
  },
};

export const recordSchema: Schema<RecordData> = {
  parse(value) {
    const record = object(value, ['id', 'value']);
    const id = recordIdSchema.parse({ id: record.id });
    if (typeof record.value !== 'string' || record.value.length > 200) {
      throw new FrameworkError(ErrorCode.VALIDATION_ERROR, 'Invalid record value');
    }
    return { ...id, value: record.value };
  },
};

export const optionalRecordSchema: Schema<RecordData | null> = {
  parse(value) {
    return value === null ? null : recordSchema.parse(value);
  },
};

export const emptyEnv: Schema<Readonly<Record<string, never>>> = {
  parse(value) {
    object(value, []);
    return Object.freeze({});
  },
};
