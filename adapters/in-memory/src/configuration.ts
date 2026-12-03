import { ErrorCode,FrameworkError,identifier } from '@adamantum/core';

export function configuredIdentifier(value: unknown): string {
  try {
    return identifier(value);
  } catch {
    throw new FrameworkError(ErrorCode.CONFIGURATION_ERROR, 'Invalid configured operation or binding ID');
  }
}

export function protectConfiguration(instance: object): void {
  Object.defineProperties(instance, {
    config: { writable: false, configurable: false },
    capabilities: { writable: false, configurable: false },
  });
}
