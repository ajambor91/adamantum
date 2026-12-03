import { emptyEnv, optionalRecordSchema, recordIdSchema, recordSchema } from './schemas.js';
import { AbstractService, ConfigProvider, FrameworkError } from '@adamantum/core';

/** Business handlers inherit API, while transport and database remain replaceable. */
export class RecordService extends AbstractService<Readonly<Record<string, never>>> {
  constructor(config: ConfigProvider) {
    super(config, 'records', {}, emptyEnv);
    this.defineOperation({
      operation: 'records.read',
      version: 1,
      input: recordIdSchema,
      output: optionalRecordSchema,
      handler: async (input, context) => {
        if (!context.database) throw new FrameworkError('CONFIGURATION_ERROR', 'Missing database');
        return optionalRecordSchema.parse(await context.database.execute('records.read', input));
      },
    });
    this.defineOperation({
      operation: 'records.write',
      version: 1,
      input: recordSchema,
      output: recordSchema,
      handler: async (input, context) => {
        if (!context.database) throw new FrameworkError('CONFIGURATION_ERROR', 'Missing database');
        return recordSchema.parse(await context.database.execute('records.write', input));
      },
    });
  }
}
