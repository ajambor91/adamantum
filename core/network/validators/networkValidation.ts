import { ConfigurationError } from '../../protocol/exceptions/ConfigurationError.js';
import { NetworkLimits } from '../constants/NetworkLimits.js';
export function fail(message: string): never { throw new ConfigurationError(message); }
export function array(value: unknown, label: string, maximum: number = NetworkLimits.MaxItems): readonly unknown[] {
    if (!Array.isArray(value) || value.length > maximum)
        fail(`Invalid ${label}`);
    return value;
}
export function unique<T>(values: readonly T[], key: (value: T) => string, label: string): void {
    if (new Set(values.map(key)).size !== values.length)
        fail(`Duplicate ${label}`);
}
export function choice<T extends string>(value: unknown, choices: Readonly<Record<string, T>>, label: string): T {
    if (typeof value !== 'string' || !Object.values(choices).includes(value as T))
        fail(`Unsupported ${label}`);
    return value as T;
}
