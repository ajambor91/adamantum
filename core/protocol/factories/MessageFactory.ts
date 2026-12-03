import type { OperationContract } from '../../communication/OperationContract.js';
import type { RequestContext } from '../../service/RequestContext.js';
import { MessageType } from '../constants/MessageType.js';
import { JsonContentType,PayloadSchemaVersion,ProtocolVersion } from '../constants/ProtocolVersion.js';
import type { JsonValue } from '../JsonValue.js';
import type { MessageLimits } from '../MessageLimits.js';
import { DEFAULT_LIMITS } from '../MessageLimits.js';
import { RequestMessage } from '../messages/RequestMessage.js';
import type { RuntimePrimitives } from '../RuntimePrimitives.js';
import { JsonValidator } from '../validators/JsonValidator.js';
import { address } from '../validators/validationHelpers.js';
export class MessageFactory {
  constructor(readonly source: string, readonly runtime: RuntimePrimitives, readonly limits: MessageLimits = DEFAULT_LIMITS) { address(source); Object.freeze(this); }
  request<I extends JsonValue, O extends JsonValue>(contract: OperationContract<I, O>, input: I, parent?: RequestContext): RequestMessage {
    const now = this.runtime.now();
    return new RequestMessage({
      header: { version: ProtocolVersion, type: MessageType.Request, messageId: this.runtime.nextId(), createdAt: now,
        expiresAt: Math.min(now + this.limits.maxLifetimeMs, parent?.expiresAt ?? Number.MAX_SAFE_INTEGER) },
      routing: { source: this.source, destination: contract.destination, operation: contract.operation, operationVersion: contract.version },
      payload: { schemaVersion: PayloadSchemaVersion, contentType: JsonContentType, data: new JsonValidator(this.limits).parse(contract.input.parse(input)) },
      transit: { traceId: parent?.traceId ?? this.runtime.nextId(), attempt: 0, hopCount: parent ? parent.hopCount + 1 : 0 },
    }, this.limits, now);
  }
}
