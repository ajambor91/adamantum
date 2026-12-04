import type { ConnectionDefinition } from './ConnectionDefinition.js';
import type { ComponentInstance } from './ComponentInstance.js';
import type { TransportBinding } from './TransportBinding.js';
export interface ProjectedRoute {
    readonly connection: ConnectionDefinition;
    readonly target: ComponentInstance;
    readonly binding: TransportBinding;
}
