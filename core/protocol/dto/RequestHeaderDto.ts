export interface RequestHeaderDto {
  readonly version: 1;
  readonly type: 'REQUEST';
  readonly messageId: string;
  readonly createdAt: number;
  readonly expiresAt: number;
}
