import {
  DEFAULT_LIMITS,
  FrameworkError,
  exactKeys,
  identifier,
  jsonObject,
  parseJson,
  positiveInteger,
  type MessageLimits,
} from '../protocol/index.js';

export interface ComponentConfig {
  readonly identity: string;
  /** Logical dependency IDs; binding objects belong to Env, never Config. */
  readonly dependencies: readonly string[];
}

export interface OperationPolicy {
  readonly destination: string;
  readonly operation: string;
  readonly version: number;
  readonly access: 'public' | 'authenticated' | 'authorized' | 'system';
  readonly signing: 'none' | 'authorization-jwt';
  readonly delivery: 'direct' | 'queued';
  readonly dataAccess: 'none' | 'direct' | 'gateway';
  readonly persistence: 'none' | 'metadata' | 'reliable';
  readonly response: 'inline' | 'egress';
  readonly transport: string;
  readonly binding: string;
  readonly allowedCallers: readonly string[];
  readonly database?: string;
}

export interface ModuleConfig {
  readonly auth: boolean;
  readonly securityIssuer: boolean;
  readonly balancer: boolean;
  readonly queue: boolean;
  readonly egress: boolean;
  readonly sessionRegistry: boolean;
  readonly redisGateway: boolean;
  readonly databaseGateway: boolean;
  readonly messageStore: boolean;
}

export interface FrameworkConfig {
  readonly version: string;
  readonly modules: ModuleConfig;
  readonly limits: MessageLimits;
  readonly components: readonly ComponentConfig[];
  readonly operations: readonly OperationPolicy[];
}

const MODULES = [
  'auth', 'securityIssuer', 'balancer', 'queue', 'egress', 'sessionRegistry',
  'redisGateway', 'databaseGateway', 'messageStore',
] as const;

function bad(message: string): never {
  throw new FrameworkError('CONFIGURATION_ERROR', message);
}

function strings(value: unknown, label: string, nonempty = false): readonly string[] {
  if (!Array.isArray(value) || (nonempty && value.length === 0)) bad(`Invalid ${label}`);
  const result = value.map((entry: unknown) => identifier(entry, label));
  if (new Set(result).size !== result.length) bad(`Duplicate ${label}`);
  return Object.freeze(result);
}

function modules(value: unknown): ModuleConfig {
  const object = value === undefined ? {} : jsonObject(value, 'modules');
  exactKeys(object, [], MODULES);
  const result: Record<string, boolean> = {};
  for (const name of MODULES) {
    const enabled = Object.hasOwn(object, name) ? object[name] : false;
    if (typeof enabled !== 'boolean') bad('Module flags must be booleans');
    if (enabled) bad('Optional modules are not implemented in stages 0–1');
    result[name] = enabled;
  }
  return Object.freeze(result) as unknown as ModuleConfig;
}

function messageLimits(value: unknown): MessageLimits {
  const object = value === undefined ? {} : jsonObject(value, 'limits');
  exactKeys(object, [], ['maxMessageBytes', 'maxJsonDepth', 'maxHops', 'maxLifetimeMs']);
  const result = {
    maxMessageBytes: positiveInteger(Object.hasOwn(object, 'maxMessageBytes') ? object.maxMessageBytes : DEFAULT_LIMITS.maxMessageBytes, 'maxMessageBytes'),
    maxJsonDepth: positiveInteger(Object.hasOwn(object, 'maxJsonDepth') ? object.maxJsonDepth : DEFAULT_LIMITS.maxJsonDepth, 'maxJsonDepth'),
    maxHops: positiveInteger(Object.hasOwn(object, 'maxHops') ? object.maxHops : DEFAULT_LIMITS.maxHops, 'maxHops'),
    maxLifetimeMs: positiveInteger(Object.hasOwn(object, 'maxLifetimeMs') ? object.maxLifetimeMs : DEFAULT_LIMITS.maxLifetimeMs, 'maxLifetimeMs'),
  };
  if (result.maxMessageBytes > 1_048_576 || result.maxJsonDepth > 64 ||
      result.maxHops > 128 || result.maxLifetimeMs > 86_400_000) {
    bad('Configured limits exceed the supported v1 bounds');
  }
  return Object.freeze(result);
}

function component(value: unknown): ComponentConfig {
  const object = jsonObject(value, 'component');
  exactKeys(object, ['identity', 'dependencies']);
  return Object.freeze({
    identity: identifier(object.identity, 'component identity'),
    dependencies: strings(object.dependencies, 'dependency'),
  });
}

function assertAcyclic(components: readonly ComponentConfig[]): void {
  const declared = new Map(components.map((entry) => [entry.identity, entry]));
  const visited = new Set<string>();
  const active = new Set<string>();
  const visit = (identity: string): void => {
    if (active.has(identity)) bad('Cyclic component dependencies');
    if (visited.has(identity)) return;
    active.add(identity);
    for (const dependency of declared.get(identity)?.dependencies ?? []) {
      // Other dependency IDs identify adapters, whose objects are supplied by Env.
      if (declared.has(dependency)) visit(dependency);
    }
    active.delete(identity);
    visited.add(identity);
  };
  for (const entry of components) visit(entry.identity);
}

function policy(value: unknown, components: readonly ComponentConfig[]): OperationPolicy {
  const object = jsonObject(value, 'operation policy');
  exactKeys(object, [
    'destination', 'operation', 'version', 'access', 'signing', 'delivery', 'dataAccess',
    'persistence', 'response', 'transport', 'binding', 'allowedCallers',
  ], ['database']);
  if (typeof object.destination !== 'string' ||
      !/^service:\/\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(object.destination)) {
    bad('Operations must target a logical service address');
  }
  // Unsupported requirements never degrade to the minimal policy, even when a
  // module flag is set. Security/queue/gateway implementations arrive later.
  if (object.access !== 'public') bad('Only explicitly public operations are supported in stage 1');
  if (object.signing !== 'none') bad('Signing requires a security implementation');
  if (object.delivery !== 'direct') bad('Queued delivery is not implemented');
  if (object.response !== 'inline') bad('Egress responses are not implemented');
  if (object.persistence !== 'none') bad('Message persistence is not implemented');
  if (object.dataAccess !== 'none' && object.dataAccess !== 'direct') {
    bad('Only none/direct database access is supported');
  }
  const binding = identifier(object.binding, 'binding');
  const target = components.find((entry) => entry.identity === binding);
  if (!target) bad('Operation binding does not identify a declared component');
  const allowedCallers = strings(object.allowedCallers, 'allowed caller', true);
  if (allowedCallers.some((caller) => !components.some((entry) => entry.identity === caller))) {
    bad('Allowed caller does not identify a declared component');
  }
  let database: string | undefined;
  if (object.dataAccess === 'direct') {
    database = identifier(object.database, 'database dependency');
    if (!target.dependencies.includes(database)) bad('Database dependency is not declared by the component');
  } else if (Object.hasOwn(object, 'database')) {
    bad('An operation without data access cannot select a database');
  }
  return Object.freeze({
    destination: object.destination,
    operation: identifier(object.operation, 'operation'),
    version: positiveInteger(object.version, 'operation version'),
    access: object.access,
    signing: object.signing,
    delivery: object.delivery,
    dataAccess: object.dataAccess,
    persistence: object.persistence,
    response: object.response,
    transport: identifier(object.transport, 'transport'),
    binding,
    allowedCallers,
    ...(database === undefined ? {} : { database }),
  });
}

/** A validated, immutable configuration snapshot local to one composition root. */
export class ConfigProvider {
  readonly config: FrameworkConfig;

  constructor(input: unknown) {
    try {
      const object = jsonObject(parseJson(input, { maxMessageBytes: 1_048_576, maxJsonDepth: 32 }), 'config');
      exactKeys(object, ['version', 'components', 'operations'], ['modules', 'limits']);
      if (!Array.isArray(object.components) || object.components.length === 0) bad('Components are required');
      if (!Array.isArray(object.operations) || object.operations.length === 0) bad('Operations are required');
      const components = Object.freeze(object.components.map(component));
      if (new Set(components.map((entry) => entry.identity)).size !== components.length) {
        bad('Duplicate component identity');
      }
      assertAcyclic(components);
      const operations = Object.freeze(object.operations.map((entry: unknown) => policy(entry, components)));
      const keys = operations.map((entry) => JSON.stringify([entry.destination, entry.operation, entry.version]));
      if (new Set(keys).size !== keys.length) bad('Duplicate operation identity');
      this.config = Object.freeze({
        version: identifier(object.version, 'config version'),
        modules: modules(object.modules),
        limits: messageLimits(object.limits),
        components,
        operations,
      });
      Object.freeze(this);
    } catch (error) {
      if (error instanceof FrameworkError && error.code === 'CONFIGURATION_ERROR') throw error;
      if (error instanceof FrameworkError) bad(error.message);
      bad('Invalid configuration');
    }
  }

  component(identity: string): ComponentConfig {
    const found = this.config.components.find((entry) => entry.identity === identity);
    if (!found) bad('Component identity is not declared');
    return found;
  }
}
