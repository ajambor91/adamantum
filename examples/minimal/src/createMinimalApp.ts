import { IngressRouter } from './IngressRouter.js';
import { RecordService } from './RecordService.js';
import { minimalManifest } from './minimalManifest.js';
import { optionalRecordSchema, recordIdSchema, recordSchema } from './schemas.js';
import type { RecordData } from './schemas.js';
import { DependencyRegistry, LocalDependencyProvider, databaseToken, ConfigProvider, OperationRegistry, RouterDispatcher, ServiceDispatcher } from '@adamantum/core';
import type { JsonValue, RequestMessage, RuntimePrimitives } from '@adamantum/core';
import { createInMemoryRuntime, databaseOperation, FakeDatabaseAdapter, InMemoryTransport } from '@adamantum/in-memory';

export function createMinimalApp(runtime: RuntimePrimitives = createInMemoryRuntime()) {
  const config = new ConfigProvider(minimalManifest());
  const registry = new OperationRegistry(config);
  const records = new Map<string, RecordData>();
  const database = new FakeDatabaseAdapter(new Map([
    ['records.read', databaseOperation({
      input: recordIdSchema,
      output: optionalRecordSchema,
      handler: ({ id }) => records.get(id) ?? null,
    })],
    ['records.write', databaseOperation({
      input: recordSchema,
      output: recordSchema,
      handler: (record) => {
        records.set(record.id, record);
        return record;
      },
    })],
  ]));
  const serviceDispatcher = new ServiceDispatcher({
    service: new RecordService(config),
    registry,
    dependencies: new DependencyRegistry(new Map([['records-db', new LocalDependencyProvider(databaseToken, database)]])),
    runtime,
  });
  const transport = new InMemoryTransport(new Map([
    ['records', serviceDispatcher.endpoint('ingress')],
  ]));
  const router = new RouterDispatcher({
    router: new IngressRouter(config),
    registry,
    transports: new Map([['memory', transport]]),
    runtime,
  });
  const endpoint = router.clientEndpoint({ source: 'client://session/local-demo' });

  function request(operation: string, data: JsonValue): RequestMessage {
    const now = runtime.now();
    return {
      header: {
        version: 1,
        type: 'REQUEST',
        messageId: runtime.nextId(),
        createdAt: now,
        expiresAt: now + 30_000,
      },
      routing: {
        source: 'client://session/untrusted',
        destination: 'service://records',
        operation,
        operationVersion: 1,
      },
      payload: { schemaVersion: 1, contentType: 'application/json', data },
      transit: { traceId: runtime.nextId(), attempt: 0, hopCount: 0 },
    };
  }

  return Object.freeze({ config, endpoint, request });
}
