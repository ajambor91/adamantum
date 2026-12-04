export interface MessageTransitDto {
  readonly traceId: string;
  readonly attempt: number;
  readonly hopCount: number;
}
