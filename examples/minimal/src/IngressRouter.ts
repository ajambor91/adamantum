import { emptyEnv } from './schemas.js';
import { AbstractRouter, ConfigProvider } from '@adamantum/core';

export class IngressRouter extends AbstractRouter<Readonly<Record<string, never>>> {
  constructor(config: ConfigProvider) {
    super(config, 'ingress', {}, emptyEnv);
  }
}
