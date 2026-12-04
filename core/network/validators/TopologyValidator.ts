import { ComponentGraphValidator } from '../../config/validators/ComponentGraphValidator.js';
import type { NetworkManifest } from '../contracts/NetworkManifest.js';
import type { DeploymentManifest } from '../contracts/DeploymentManifest.js';
import { fail } from './networkValidation.js';
export class TopologyValidator {
    validate(network: NetworkManifest, deployment: DeploymentManifest): void {
        const components = new Map(network.components.map(c => [c.id, c]));
        for (const c of network.components) {
            if (!network.trustDomains.some(d => d.id === c.trustDomain))
                fail('Unknown trust domain');
            if (c.dependencies.some(id => !components.has(id)))
                fail('Unknown construction dependency');
        }
        new ComponentGraphValidator().parse(network.components.map(c => ({ identity: c.id, dependencies: c.dependencies })));
        for (const c of network.connections) {
            if (!components.has(c.source) || !components.has(c.target))
                fail('Unknown connection component');
            if (!components.get(c.target)!.operations.some(op => op.operation === c.operation && op.version === c.version))
                fail('Unknown connection operation');
        }
        const instances = new Map(deployment.instances.map(i => [i.id, i]));
        for (const instance of deployment.instances) {
            if (!components.has(instance.component) || !deployment.deployments.some(d => d.id === instance.deployment))
                fail('Unknown instance component or deployment');
        }
        for (const route of deployment.routes) {
            const edge = network.connections.find(c => c.id === route.connection), source = instances.get(route.sourceInstance), target = instances.get(route.targetInstance), binding = deployment.bindings.find(b => b.id === route.binding);
            if (!edge || !source || !target || !binding || source.component !== edge.source || target.component !== edge.target || edge.profile !== binding.profile)
                fail('Invalid instance route');
        }
        for (const instance of deployment.instances)
            for (const edge of network.connections.filter(c => c.source === instance.component)) {
                if (!deployment.routes.some(r => r.sourceInstance === instance.id && r.connection === edge.id))
                    fail('Missing explicit instance route');
            }
    }
}
