import type { ErrorCode } from './constants/ErrorCode.js';
export { ErrorCode } from './constants/ErrorCode.js';
export class FrameworkError extends Error {
  constructor(readonly code: ErrorCode, message: string) {
    super(message);
    this.name = 'FrameworkError';
  }
}
