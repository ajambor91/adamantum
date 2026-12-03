import { emptyEnv, optionalRecordSchema, recordIdSchema, recordSchema } from './schemas.js';
import { AbstractService, ConfigProvider, databaseToken } from '@adamantum/core';

/** Business handlers inherit API, while transport and database remain replaceable. */
export class RecordService extends AbstractService<Readonly<Record<string, never>>> {
  constructor(config: ConfigProvider) {
    super(config, 'records', {}, emptyEnv);
    this.defineOperation({
      dependencies: { database: databaseToken },
      operation: 'records.read',
      version: 1,
      input: recordIdSchema,
      output: optionalRecordSchema,
      handler: async (input, _context, deps) => {
        return optionalRecordSchema.parse(await deps.database.execute('records.read', input));
      },
    });
    this.defineOperation({
      dependencies: { database: databaseToken },
      operation: 'records.write',
      version: 1,
      input: recordSchema,
      output: recordSchema,
      handler: async (input, _context, deps) => {
        return recordSchema.parse(await deps.database.execute('records.write', input));
      },
    });
  }
}
