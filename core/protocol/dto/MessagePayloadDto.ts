import type { JsonValue } from '../JsonValue.js';
export interface MessagePayloadDto {
  readonly schemaVersion: 1;
  readonly contentType: 'application/json';
  readonly data: JsonValue;
}
