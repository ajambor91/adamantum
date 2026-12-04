import type { NetworkProfile } from '../constants/NetworkProfile.js';
import type { OperationReference } from './OperationReference.js';
export interface ConnectionDefinition extends OperationReference {
    readonly id: string;
    readonly source: string;
    readonly target: string;
    readonly profile: NetworkProfile;
}
