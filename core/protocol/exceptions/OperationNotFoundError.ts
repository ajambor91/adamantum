import { FrameworkError } from '../FrameworkError.js';
import { ErrorCode } from '../constants/ErrorCode.js';
export class OperationNotFoundError extends FrameworkError {
  constructor(diagnostic = 'OperationNotFoundError') { super(ErrorCode.OPERATION_NOT_FOUND, diagnostic); this.name = 'OperationNotFoundError'; }
}
