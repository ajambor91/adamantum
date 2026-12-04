import type { JsonContentType, PayloadSchemaVersion } from '../constants/ProtocolVersion.js';
import type { JsonValue } from '../JsonValue.js';
export interface MessagePayloadDto {
  readonly schemaVersion: typeof PayloadSchemaVersion;
  readonly contentType: typeof JsonContentType;
  readonly data: JsonValue;
}
