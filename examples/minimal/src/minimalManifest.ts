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
      dataAccess: 'direct',
      persistence: 'none',
      response: 'inline',
      transport: 'memory',
      binding: 'records',
      database: 'records-db',
      allowedCallers: ['ingress'],
    })),
  };
}
