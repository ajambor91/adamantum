import { ConfigurationError } from '../protocol/exceptions/ConfigurationError.js';
import { NetworkDefinition } from './NetworkDefinition.js';
/** A local immutable index, not an authority or network service. */
export class NetworkRegistry {
    readonly #definition: NetworkDefinition;
    constructor(definition: NetworkDefinition) { if (!(definition instanceof NetworkDefinition))
        throw new ConfigurationError('Validated network definition required'); this.#definition = definition; Object.freeze(this); }
    component(id: string) { const result = this.#definition.manifest.components.find(c => c.id === id); if (!result)
        throw new ConfigurationError('Unknown network component'); return result; }
    instance(id: string) { const result = this.#definition.deployment.instances.find(i => i.id === id); if (!result)
        throw new ConfigurationError('Unknown network instance'); return result; }
    instances(component: string) { this.component(component); return Object.freeze(this.#definition.deployment.instances.filter(i => i.component === component)); }
    uniqueInstance(component: string) { const instances = this.instances(component); if (instances.length !== 1)
        throw new ConfigurationError('Target instance unavailable or ambiguous'); return instances[0]!; }
}
