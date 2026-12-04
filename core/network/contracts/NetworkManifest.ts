import type { ComponentDefinition } from './ComponentDefinition.js';
import type { ConnectionDefinition } from './ConnectionDefinition.js';
import type { TrustDomain } from './TrustDomain.js';
export interface NetworkManifest {
    readonly id: string;
    readonly version: string;
    readonly trustDomains: readonly TrustDomain[];
    readonly components: readonly ComponentDefinition[];
    readonly connections: readonly ConnectionDefinition[];
}
