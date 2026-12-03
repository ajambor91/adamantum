export interface TransportCapabilities {
  readonly request: boolean;
  readonly send: boolean;
  readonly durable: boolean;
}
