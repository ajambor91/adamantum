import { FrameworkError } from '../FrameworkError.js';
import { ErrorCode } from '../constants/ErrorCode.js';
export class ConfigurationError extends FrameworkError {
  constructor(diagnostic = 'ConfigurationError') { super(ErrorCode.CONFIGURATION_ERROR, diagnostic); this.name = 'ConfigurationError'; }
}
