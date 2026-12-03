export const now = 1_800_000_000_000;

export const limits = {
  maxMessageBytes: 65_536,
  maxJsonDepth: 32,
  maxHops: 16,
  maxLifetimeMs: 60_000,
};

export function request(operation = 'records.read', data = { id: 'one' }) {
  return {
    header: {
      version: 1,
      type: 'REQUEST',
      messageId: 'message-one',
      createdAt: now,
      expiresAt: now + 30_000,
    },
    routing: {
      source: 'client://session/untrusted',
      destination: 'service://records',
      operation,
      operationVersion: 1,
      replyTo: 'client://session/spoofed',
    },
    payload: { schemaVersion: 1, contentType: 'application/json', data },
    transit: { traceId: 'trace-one', attempt: 0, hopCount: 0 },
  };
}

export function manifest() {
  return {
    version: 'test-v1',
    modules: {
      auth: false,
      securityIssuer: false,
      balancer: false,
      queue: false,
      egress: false,
      sessionRegistry: false,
      redisGateway: false,
      databaseGateway: false,
      messageStore: false,
    },
    limits: { ...limits },
    components: [
      { identity: 'ingress', dependencies: ['records'] },
      { identity: 'records', dependencies: ['records-db'] },
      { identity: 'untrusted', dependencies: [] },
    ],
    operations: ['records.read', 'records.write'].map((operation) => ({
      destination: 'service://records',
      operation,
      version: 1,
      access: 'public',
      signing: 'none',
      delivery: 'direct',
      dependencies: { database: { contract: 'database.v1', provider: 'local', binding: 'records-db', allowedOperations: [operation], capabilities: {} } },
      persistence: 'none',
      response: 'inline',
      transport: 'memory',
      binding: 'records',
      allowedCallers: ['ingress'],
    })),
  };
}
