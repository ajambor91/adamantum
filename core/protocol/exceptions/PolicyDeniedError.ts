import { FrameworkError } from '../FrameworkError.js';
import { ErrorCode } from '../constants/ErrorCode.js';
export class PolicyDeniedError extends FrameworkError {
  constructor(diagnostic = 'PolicyDeniedError') { super(ErrorCode.POLICY_DENIED, diagnostic); this.name = 'PolicyDeniedError'; }
}
