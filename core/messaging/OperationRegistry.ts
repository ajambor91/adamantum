import type { ConfigProvider } from '../config/ConfigProvider.js';
import type { OperationPolicy } from '../config/OperationPolicy.js';
import { FrameworkError } from '../protocol/FrameworkError.js';
import type { RequestMessage } from '../protocol/Message.js';

const operationKey = (destination: string, operation: string, version: number): string =>
  JSON.stringify([destination, operation, version]);

/** A snapshot of trusted operation metadata shared by ingress and service. */
export class OperationRegistry {
  readonly provider: ConfigProvider;
  readonly #operations = new Map<string, OperationPolicy>();

  constructor(provider: ConfigProvider) {
    this.provider = provider;
    for (const policy of provider.config.operations) {
      const key = operationKey(policy.destination, policy.operation, policy.version);
      if (this.#operations.has(key)) {
        throw new FrameworkError('CONFIGURATION_ERROR', 'Duplicate operation policy');
      }
      this.#operations.set(key, policy);
    }
    Object.freeze(this);
  }

  resolve(request: RequestMessage): OperationPolicy {
    const policy = this.#operations.get(operationKey(
      request.routing.destination, request.routing.operation, request.routing.operationVersion,
    ));
    if (policy === undefined) {
      throw new FrameworkError('OPERATION_NOT_FOUND', 'Operation is not registered');
    }
    return policy;
  }

  forComponent(identity: string): readonly OperationPolicy[] {
    return Object.freeze([...this.#operations.values()].filter((policy) => policy.binding === identity));
  }
}
