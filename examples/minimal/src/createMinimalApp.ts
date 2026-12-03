import type { JsonValue,RequestMessage,RuntimePrimitives } from '@adamantum/core';
import { ConfigProvider,databaseToken,DependencyRegistry,LocalDependencyProvider,MessageFactory,OperationContract,OperationRegistry,RouterDispatcher,ServiceDispatcher } from '@adamantum/core';
import { createInMemoryRuntime,databaseOperation,FakeDatabaseAdapter,InMemoryTransport } from '@adamantum/in-memory';
import { IngressRouter } from './IngressRouter.js';
import { RecordService } from './RecordService.js';
import { minimalManifest } from './minimalManifest.js';
import type { RecordData } from './schemas.js';
import { optionalRecordSchema,recordIdSchema,recordSchema } from './schemas.js';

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

  const factory = new MessageFactory('client://session/untrusted', runtime);
  function request(operation: string, data: JsonValue): RequestMessage {
    const input = operation === 'records.read' ? recordIdSchema : recordSchema;
    return factory.request(new OperationContract('service://records', operation, 1, input, optionalRecordSchema), input.parse(data)).toWire();
  }

  return Object.freeze({ config, endpoint, request });
}
