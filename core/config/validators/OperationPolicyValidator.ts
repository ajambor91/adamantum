import { OperationPolicyValues } from '../OperationPolicyValues.js';
import { DependencyManifestValidator } from '../../dependencies/DependencyManifestValidator.js';
import { exactKeys,identifier,jsonObject,positiveInteger } from '../../protocol/validation.js';
import type { ComponentConfig } from '../ComponentConfig.js';
import type { OperationPolicy } from '../OperationPolicy.js';

import { bad,strings } from '../configurationHelpers.js';
export class OperationPolicyValidator {
parse(value: unknown, components: readonly ComponentConfig[]): OperationPolicy {
  const object = jsonObject(value, 'operation policy');
  exactKeys(object, [
    'destination', 'operation', 'version', 'access', 'signing', 'delivery', 'dependencies',
    'persistence', 'response', 'transport', 'binding', 'allowedCallers',
  ]);
  if (typeof object.destination !== 'string' ||
      !/^service:\/\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(object.destination)) {
    bad('Operations must target a logical service address');
  }
  // Unsupported requirements never degrade to the minimal policy, even when a
  // module flag is set. Security/queue/gateway implementations arrive later.
  if (object.access !== OperationPolicyValues.Access.Public) bad('Only explicitly public operations are supported in stage 1');
  if (object.signing !== OperationPolicyValues.Signing.None) bad('Signing requires a security implementation');
  if (object.delivery !== OperationPolicyValues.Delivery.Direct) bad('Queued delivery is not implemented');
  if (object.response !== OperationPolicyValues.Response.Inline) bad('Egress responses are not implemented');
  if (object.persistence !== OperationPolicyValues.Persistence.None) bad('Message persistence is not implemented');
  const binding = identifier(object.binding, 'binding');
  const target = components.find((entry) => entry.identity === binding);
  if (!target) bad('Operation binding does not identify a declared component');
  const allowedCallers = strings(object.allowedCallers, 'allowed caller', true);
  if (allowedCallers.some((caller) => !components.some((entry) => entry.identity === caller))) {
    bad('Allowed caller does not identify a declared component');
  }
  const dependencies = new DependencyManifestValidator().parse(object.dependencies);
  if (Object.values(dependencies).some(d => !target.dependencies.includes(d.binding))) bad('Undeclared dependency binding');
  return Object.freeze({
    destination: object.destination,
    operation: identifier(object.operation, 'operation'),
    version: positiveInteger(object.version, 'operation version'),
    access: object.access,
    signing: object.signing,
    delivery: object.delivery,
    dependencies,
    persistence: object.persistence,
    response: object.response,
    transport: identifier(object.transport, 'transport'),
    binding,
    allowedCallers,
  });

}
}
