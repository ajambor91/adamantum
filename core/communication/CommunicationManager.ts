import { AddressScheme } from '../protocol/constants/AddressScheme.js';
import { MessageDispatcher } from '../messaging/MessageDispatcher.js';
import { OperationRegistry } from '../messaging/OperationRegistry.js';
import { FrameworkError } from '../protocol/FrameworkError.js';
import type { JsonValue } from '../protocol/JsonValue.js';
import type { RuntimePrimitives } from '../protocol/RuntimePrimitives.js';
import { ErrorCode } from '../protocol/constants/ErrorCode.js';
import { MessageType } from '../protocol/constants/MessageType.js';
import { PolicyDeniedError } from '../protocol/exceptions/PolicyDeniedError.js';
import { MessageFactory } from '../protocol/factories/MessageFactory.js';
import { JsonValidator } from '../protocol/validators/JsonValidator.js';
import type { RequestContext } from '../service/RequestContext.js';
import type { AbstractTransport } from '../transport/AbstractTransport.js';
import { OperationClient } from './OperationClient.js';
import type { OperationContract } from './OperationContract.js';
/** Local runtime coordinator, not a central server. Only fixed clients enter handler deps. */
export class CommunicationManager {
  readonly #messages: MessageDispatcher;
  readonly #factory: MessageFactory;
  constructor(readonly identity: string, readonly registry: OperationRegistry, transports: ReadonlyMap<string, AbstractTransport>, readonly runtime: RuntimePrimitives) {
    registry.provider.component(identity);
    this.#messages = new MessageDispatcher({transports, limits: registry.provider.config.limits, runtime});
    this.#factory = new MessageFactory(`${AddressScheme.Service}${identity}`, runtime, registry.provider.config.limits);
    for (const policy of registry.provider.config.operations) {
      if (policy.allowedCallers.includes(identity)) this.#messages.assertAvailable(policy);
    }
  }
  client<I extends JsonValue, O extends JsonValue>(contract: OperationContract<I, O>, context: RequestContext): OperationClient<I, O> {
    const parent = Object.freeze({ ...context });
    return new OperationClient(contract, input => this.request(contract, input, parent));
  }
  private async request<I extends JsonValue, O extends JsonValue>(contract: OperationContract<I, O>, input: I, parent: RequestContext): Promise<O> {
    const message = this.#factory.request(contract, input, parent).toWire();
    const policy = this.registry.resolve(message);
    if (!policy.allowedCallers.includes(this.identity) || !(this.registry.provider.component(this.identity).outbound ?? this.registry.provider.component(this.identity).dependencies).includes(policy.binding)) throw new PolicyDeniedError('Outbound operation denied');
    const response = await this.#messages.dispatch(policy, message);
    if (response.header.type === MessageType.Error) throw new FrameworkError(ErrorCode.INTERNAL_ERROR, 'Remote operation failed');
    const validator = new JsonValidator(this.registry.provider.config.limits);
    const output = contract.output.parse(validator.parse(response.payload.data));
    return validator.parse(output) as O;
  }
}
