export interface MessageRoutingDto {
  readonly source: string;
  readonly destination: string;
  readonly operation: string;
  readonly operationVersion: number;
  readonly replyTo?: string;
}
