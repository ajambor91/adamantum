import type { ComponentInstance } from './ComponentInstance.js';
import type { DeploymentBinding } from './DeploymentBinding.js';
import type { InstanceRoute } from './InstanceRoute.js';
import type { TransportBinding } from './TransportBinding.js';
export interface DeploymentManifest {
    readonly deployments: readonly DeploymentBinding[];
    readonly instances: readonly ComponentInstance[];
    readonly bindings: readonly TransportBinding[];
    readonly routes: readonly InstanceRoute[];
}
