import { FrameworkError } from '../FrameworkError.js';
import { ErrorCode } from '../constants/ErrorCode.js';
export class ValidationError extends FrameworkError {
  constructor(diagnostic = 'ValidationError') { super(ErrorCode.VALIDATION_ERROR, diagnostic); this.name = 'ValidationError'; }
}
