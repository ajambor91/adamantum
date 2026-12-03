import type { JsonValue } from './JsonValue.js';

interface RequestHeader {
  readonly version: 1;
  readonly type: 'REQUEST';
  readonly messageId: string;
  readonly createdAt: number;
  readonly expiresAt: number;
}

interface ResponseHeader {
  readonly version: 1;
  readonly type: 'RESPONSE' | 'ERROR';
  readonly messageId: string;
  readonly correlationId: string;
  readonly createdAt: number;
  readonly expiresAt: number;
}

export interface MessageRouting {
  readonly source: string;
  readonly destination: string;
  readonly operation: string;
  readonly operationVersion: number;
  readonly replyTo?: string;
}

export interface MessagePayload {
  readonly schemaVersion: 1;
  readonly contentType: 'application/json';
  readonly data: JsonValue;
}

export interface MessageTransit {
  readonly traceId: string;
  readonly attempt: number;
  readonly hopCount: number;
}

export interface RequestMessage {
  readonly header: RequestHeader;
  readonly routing: MessageRouting;
  readonly payload: MessagePayload;
  readonly transit: MessageTransit;
}

export interface ResponseMessage {
  readonly header: ResponseHeader;
  readonly routing: MessageRouting;
  readonly payload: MessagePayload;
  readonly transit: MessageTransit;
}

export type Message = RequestMessage | ResponseMessage;
