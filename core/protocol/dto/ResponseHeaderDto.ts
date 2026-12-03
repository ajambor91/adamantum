import type { MessageType } from '../constants/MessageType.js';
import type { ProtocolVersion } from '../constants/ProtocolVersion.js';
export interface ResponseHeaderDto {
  readonly version: typeof ProtocolVersion;
  readonly type: typeof MessageType.Response | typeof MessageType.Error;
  readonly messageId: string;
  readonly correlationId: string;
  readonly createdAt: number;
  readonly expiresAt: number;
}
