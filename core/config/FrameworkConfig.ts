import type { MessageLimits } from '../protocol/MessageLimits.js';
import type { ComponentConfig } from './ComponentConfig.js';
import type { ModuleConfig } from './ModuleConfig.js';
import type { OperationPolicy } from './OperationPolicy.js';

export interface FrameworkConfig {
  readonly version: string;
  readonly modules: ModuleConfig;
  readonly limits: MessageLimits;
  readonly components: readonly ComponentConfig[];
  readonly operations: readonly OperationPolicy[];
}
