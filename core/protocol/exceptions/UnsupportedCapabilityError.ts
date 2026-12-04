import { FrameworkError } from '../FrameworkError.js';
import { ErrorCode } from '../constants/ErrorCode.js';
export class UnsupportedCapabilityError extends FrameworkError {
  constructor(diagnostic = 'UnsupportedCapabilityError') { super(ErrorCode.UNSUPPORTED_CAPABILITY, diagnostic); this.name = 'UnsupportedCapabilityError'; }
}
