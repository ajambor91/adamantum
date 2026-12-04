import type { ComponentRole } from '../constants/ComponentRole.js';
import type { OperationReference } from './OperationReference.js';
export interface ComponentDefinition {
    readonly id: string;
    readonly address: string;
    readonly role: ComponentRole;
    readonly trustDomain: string;
    readonly dependencies: readonly string[];
    readonly resources: readonly string[];
    readonly operations: readonly OperationReference[];
}
