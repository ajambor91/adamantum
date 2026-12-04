export const ProtocolFields = Object.freeze({
  Envelope: Object.freeze(['header', 'routing', 'payload', 'transit']),
  Header: Object.freeze(['version', 'type', 'messageId', 'createdAt', 'expiresAt']),
  ResponseCorrelation: 'correlationId',
  Routing: Object.freeze(['source', 'destination', 'operation', 'operationVersion']),
  Reply: Object.freeze(['replyTo']),
  Payload: Object.freeze(['schemaVersion', 'contentType', 'data']),
  Transit: Object.freeze(['traceId', 'attempt', 'hopCount']),
} as const);
