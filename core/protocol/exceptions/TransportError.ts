import { FrameworkError } from '../FrameworkError.js';
import { ErrorCode } from '../constants/ErrorCode.js';
export class TransportError extends FrameworkError {
  constructor(diagnostic = 'TransportError') { super(ErrorCode.TRANSPORT_ERROR, diagnostic); this.name = 'TransportError'; }
}
