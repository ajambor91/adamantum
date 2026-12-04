import type { ComponentNetworkConfig } from './contracts/ComponentNetworkConfig.js';
import { NetworkDefinition } from './NetworkDefinition.js';
import { NetworkRegistry } from './NetworkRegistry.js';
/** Projects metadata only. It never opens sockets or instantiates providers. */
export class NetworkConfigProvider {
    readonly #definition: NetworkDefinition;
    readonly #registry: NetworkRegistry;
    constructor(logical: unknown, physical: unknown) { this.#definition = new NetworkDefinition(logical, physical); this.#registry = new NetworkRegistry(this.#definition); Object.freeze(this); }
    project(instanceId: string): ComponentNetworkConfig {
        const instance = this.#registry.instance(instanceId), component = this.#registry.component(instance.component), network = this.#definition.manifest, physical = this.#definition.deployment;
        const inbound = network.connections.filter(c => c.target === component.id);
        const outbound = physical.routes.filter(r => r.sourceInstance === instanceId).map(r => Object.freeze({ connection: network.connections.find(c => c.id === r.connection)!, target: this.#registry.instance(r.targetInstance), binding: physical.bindings.find(b => b.id === r.binding)! }));
        const peers = new Set([...component.dependencies, ...inbound.map(c => c.source), ...outbound.map(r => r.connection.target)]);
        const projectedPeers = [...peers].filter(id => id !== component.id).map(id => { const c = this.#registry.component(id); return Object.freeze({ id: c.id, address: c.address, role: c.role, trustDomain: c.trustDomain }); });
        return Object.freeze({ networkId: network.id, version: network.version, component, instance, deployment: physical.deployments.find(d => d.id === instance.deployment)!, inbound: Object.freeze(inbound), outbound: Object.freeze(outbound), peers: Object.freeze(projectedPeers) });
    }
}
