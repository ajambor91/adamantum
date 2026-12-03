export interface ResponseHeaderDto {
  readonly version: 1;
  readonly type: 'RESPONSE' | 'ERROR';
  readonly messageId: string;
  readonly correlationId: string;
  readonly createdAt: number;
  readonly expiresAt: number;
}
