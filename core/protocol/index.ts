/** The v1 subset implemented by the minimal, inline runtime. */
export type JsonValue = null | boolean | number | string | readonly JsonValue[] | {
  readonly [key: string]: JsonValue;
};

export interface Schema<T> {
  parse(value: unknown): T;
}

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'CONFIGURATION_ERROR'
  | 'OPERATION_NOT_FOUND'
  | 'POLICY_DENIED'
  | 'DEADLINE_EXCEEDED'
  | 'HOP_LIMIT_EXCEEDED'
  | 'UNSUPPORTED_CAPABILITY'
  | 'TRANSPORT_ERROR'
  | 'INTERNAL_ERROR';

export class FrameworkError extends Error {
  constructor(readonly code: ErrorCode, message: string) {
    super(message);
    this.name = 'FrameworkError';
  }
}

export interface RuntimePrimitives {
  now(): number;
  nextId(): string;
}

export interface MessageLimits {
  readonly maxMessageBytes: number;
  readonly maxJsonDepth: number;
  readonly maxHops: number;
  readonly maxLifetimeMs: number;
}

export const DEFAULT_LIMITS: MessageLimits = Object.freeze({
  maxMessageBytes: 65_536,
  maxJsonDepth: 32,
  maxHops: 16,
  maxLifetimeMs: 60_000,
});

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

function invalid(message: string): never {
  throw new FrameworkError('VALIDATION_ERROR', message);
}

/** UTF-8 length without a platform-specific TextEncoder or Buffer dependency. */
function utf8Length(value: string): number {
  let bytes = 0;
  for (const character of value) {
    const point = character.codePointAt(0) ?? 0;
    bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return bytes;
}

/** Validate, bound, copy and freeze JSON before trusting it. Never calls getters/toJSON. */
export function parseJson(
  value: unknown,
  limits: Pick<MessageLimits, 'maxMessageBytes' | 'maxJsonDepth'> = DEFAULT_LIMITS,
): JsonValue {
  if (!Number.isSafeInteger(limits.maxMessageBytes) || limits.maxMessageBytes < 1 ||
      !Number.isSafeInteger(limits.maxJsonDepth) || limits.maxJsonDepth < 1) {
    invalid('Invalid JSON limits');
  }
  let bytes = 0;
  const active = new Set<object>();
  const charge = (amount: number): void => {
    bytes += amount;
    if (bytes > limits.maxMessageBytes) invalid('Message exceeds byte limit');
  };
  const visit = (item: unknown, depth: number): JsonValue => {
    if (depth > limits.maxJsonDepth) invalid('JSON exceeds depth limit');
    if (item === null || typeof item === 'boolean' || typeof item === 'string') {
      // Check length before allocating an escaped representation of a large string.
      if (typeof item === 'string' && item.length > limits.maxMessageBytes) {
        invalid('Message exceeds byte limit');
      }
      charge(utf8Length(JSON.stringify(item)));
      return item;
    }
    if (typeof item === 'number') {
      if (!Number.isFinite(item)) invalid('JSON numbers must be finite');
      charge(JSON.stringify(item).length);
      return item;
    }
    if (typeof item !== 'object') invalid('Expected JSON data');
    if (active.has(item)) invalid('Cyclic JSON is not supported');
    if (Object.getOwnPropertySymbols(item).length !== 0) invalid('JSON cannot contain symbols');
    active.add(item);
    try {
      if (Array.isArray(item)) {
        if (Object.getPrototypeOf(item) !== Array.prototype || item.length > limits.maxMessageBytes) {
          invalid('Invalid JSON array');
        }
        if (Object.getOwnPropertyNames(item).length !== item.length + 1) {
          invalid('JSON arrays must be dense and have no custom properties');
        }
        charge(2 + Math.max(0, item.length - 1));
        const result: JsonValue[] = [];
        for (let index = 0; index < item.length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(item, String(index));
          if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) {
            invalid('JSON cannot contain accessors or sparse arrays');
          }
          result.push(visit(descriptor.value, depth + 1));
        }
        return Object.freeze(result);
      }
      const prototype: unknown = Object.getPrototypeOf(item);
      if (prototype !== Object.prototype && prototype !== null) invalid('Expected a plain JSON object');
      const keys = Object.getOwnPropertyNames(item);
      charge(2 + Math.max(0, keys.length - 1));
      const result: Record<string, JsonValue> = {};
      for (const key of keys) {
        if (key === '__proto__' || key === 'prototype' || key === 'constructor') {
          invalid('Reserved JSON key');
        }
        if (key.length > limits.maxMessageBytes) invalid('Message exceeds byte limit');
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) {
          invalid('JSON cannot contain accessors or hidden properties');
        }
        charge(utf8Length(JSON.stringify(key)) + 1);
        result[key] = visit(descriptor.value, depth + 1);
      }
      return Object.freeze(result);
    } finally {
      active.delete(item);
    }
  };
  return visit(value, 0);
}

export function jsonObject(value: unknown, label = 'value'): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    invalid(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

export function exactKeys(
  object: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): void {
  for (const key of required) {
    if (!Object.hasOwn(object, key)) invalid(`Missing field: ${key}`);
  }
  for (const key of Object.keys(object)) {
    if (!required.includes(key) && !optional.includes(key)) invalid('Unknown field');
  }
}

export function identifier(value: unknown, label = 'identifier'): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/.test(value)) {
    invalid(`Invalid ${label}`);
  }
  return value;
}

export function positiveInteger(value: unknown, label: string, allowZero = false): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < (allowZero ? 0 : 1)) {
    invalid(`Invalid ${label}`);
  }
  return value;
}

export function address(value: unknown): string {
  if (typeof value !== 'string' || value.length > 256 ||
      !/^(?:service|gateway|system|client|topic):\/\/[a-zA-Z0-9][a-zA-Z0-9._:/-]*$/.test(value)) {
    invalid('Invalid logical address');
  }
  return value;
}

function envelope(value: unknown, limits: MessageLimits, response: boolean): Message {
  let decoded: unknown = value;
  if (typeof value === 'string') {
    if (value.length > limits.maxMessageBytes || utf8Length(value) > limits.maxMessageBytes) {
      invalid('Message exceeds byte limit');
    }
    try {
      decoded = JSON.parse(value) as unknown;
    } catch {
      invalid('Malformed JSON');
    }
  }
  const copy = parseJson(decoded, limits);
  const root = jsonObject(copy, 'envelope');
  exactKeys(root, ['header', 'routing', 'payload', 'transit']);
  const header = jsonObject(root.header, 'header');
  exactKeys(header, ['version', 'type', 'messageId', 'createdAt', 'expiresAt',
    ...(response ? ['correlationId'] : [])]);
  if (header.version !== 1) invalid('Unsupported protocol version');
  if (response ? header.type !== 'RESPONSE' && header.type !== 'ERROR' : header.type !== 'REQUEST') {
    invalid('Unsupported message type');
  }
  identifier(header.messageId, 'message ID');
  if (response) identifier(header.correlationId, 'correlation ID');
  const createdAt = positiveInteger(header.createdAt, 'createdAt', true);
  const expiresAt = positiveInteger(header.expiresAt, 'expiresAt');
  if (expiresAt < createdAt || (!response && expiresAt === createdAt) ||
      expiresAt - createdAt > limits.maxLifetimeMs) invalid('Invalid message lifetime');
  const routing = jsonObject(root.routing, 'routing');
  exactKeys(routing, ['source', 'destination', 'operation', 'operationVersion'], ['replyTo']);
  address(routing.source);
  address(routing.destination);
  identifier(routing.operation, 'operation');
  positiveInteger(routing.operationVersion, 'operation version');
  if (routing.replyTo !== undefined) address(routing.replyTo);
  const payload = jsonObject(root.payload, 'payload');
  exactKeys(payload, ['schemaVersion', 'contentType', 'data']);
  if (payload.schemaVersion !== 1 || payload.contentType !== 'application/json') {
    invalid('Unsupported payload format');
  }
  const transit = jsonObject(root.transit, 'transit');
  exactKeys(transit, ['traceId', 'attempt', 'hopCount']);
  identifier(transit.traceId, 'trace ID');
  positiveInteger(transit.attempt, 'attempt', true);
  positiveInteger(transit.hopCount, 'hop count', true);
  // The structure was checked field by field; parseJson created a frozen copy.
  return copy as unknown as Message;
}

export function validateRequest(value: unknown, limits: MessageLimits, now: number): RequestMessage {
  const message = envelope(value, limits, false) as RequestMessage;
  if (message.header.createdAt > now) invalid('Message timestamp is in the future');
  if (message.header.expiresAt <= now) {
    throw new FrameworkError('DEADLINE_EXCEEDED', 'Message deadline exceeded');
  }
  if (message.transit.hopCount >= limits.maxHops) {
    throw new FrameworkError('HOP_LIMIT_EXCEEDED', 'Message hop limit exceeded');
  }
  return message;
}

export function validateResponse(value: unknown, limits: MessageLimits): ResponseMessage {
  return envelope(value, limits, true) as ResponseMessage;
}

export function createResponse(
  request: RequestMessage,
  data: JsonValue,
  runtime: RuntimePrimitives,
  error?: { readonly code: ErrorCode; readonly message: string },
  limits: MessageLimits = DEFAULT_LIMITS,
): ResponseMessage {
  const now = runtime.now();
  return parseJson({
    header: {
      version: 1,
      type: error ? 'ERROR' : 'RESPONSE',
      messageId: runtime.nextId(),
      correlationId: request.header.messageId,
      createdAt: now,
      expiresAt: Math.max(now, request.header.expiresAt),
    },
    routing: {
      source: request.routing.destination,
      destination: request.routing.source,
      operation: request.routing.operation,
      operationVersion: request.routing.operationVersion,
    },
    payload: { schemaVersion: 1, contentType: 'application/json', data: error ? { ...error } : data },
    transit: { ...request.transit },
  }, limits) as unknown as ResponseMessage;
}
