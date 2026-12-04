export function minimalManifest() {
  return {
    version: 'minimal-v1',
    // Optional modules default to false; no Auth, Redis, Queue, DO or Gateway.
    components: [
      { identity: 'ingress', dependencies: ['records'] },
      { identity: 'records', dependencies: ['records-db'] },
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
