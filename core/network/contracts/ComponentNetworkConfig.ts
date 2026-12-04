import type { ComponentDefinition } from './ComponentDefinition.js';
import type { ComponentInstance } from './ComponentInstance.js';
import type { ComponentPeer } from './ComponentPeer.js';
import type { ConnectionDefinition } from './ConnectionDefinition.js';
import type { DeploymentBinding } from './DeploymentBinding.js';
import type { ProjectedRoute } from './ProjectedRoute.js';
export interface ComponentNetworkConfig {
    readonly networkId: string;
    readonly version: string;
    readonly component: ComponentDefinition;
    readonly instance: ComponentInstance;
    readonly deployment: DeploymentBinding;
    readonly inbound: readonly ConnectionDefinition[];
    readonly outbound: readonly ProjectedRoute[];
    readonly peers: readonly ComponentPeer[];
}
