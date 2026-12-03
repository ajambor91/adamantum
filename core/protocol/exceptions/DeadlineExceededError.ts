import { FrameworkError } from '../FrameworkError.js';
import { ErrorCode } from '../constants/ErrorCode.js';
export class DeadlineExceededError extends FrameworkError {
  constructor(diagnostic = 'DeadlineExceededError') { super(ErrorCode.DEADLINE_EXCEEDED, diagnostic); this.name = 'DeadlineExceededError'; }
}
