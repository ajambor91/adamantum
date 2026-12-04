import { NetworkRegistry } from '../NetworkRegistry.js';
import { AbstractComponentDiscovery } from './AbstractComponentDiscovery.js';
export class StaticComponentDiscovery extends AbstractComponentDiscovery {
    readonly #registry: NetworkRegistry;
    constructor(definition: NetworkRegistry) { super(); this.#registry = definition; Object.freeze(this); }
    async discover(component: string) { return this.#registry.instances(component); }
}
