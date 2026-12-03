import type { MessageType } from '../constants/MessageType.js';
import type { ProtocolVersion } from '../constants/ProtocolVersion.js';
export interface RequestHeaderDto {
  readonly version: typeof ProtocolVersion;
  readonly type: typeof MessageType.Request;
  readonly messageId: string;
  readonly createdAt: number;
  readonly expiresAt: number;
}
