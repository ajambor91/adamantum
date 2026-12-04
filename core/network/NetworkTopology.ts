import { NetworkDefinition } from './NetworkDefinition.js';
import { NetworkRegistry } from './NetworkRegistry.js';
export class NetworkTopology {
    readonly #definition: NetworkDefinition;
    readonly #registry: NetworkRegistry;
    constructor(definition: NetworkDefinition) { this.#registry = new NetworkRegistry(definition); this.#definition = definition; Object.freeze(this); }
    outgoing(component: string) { this.#registry.component(component); return Object.freeze(this.#definition.manifest.connections.filter(c => c.source === component)); }
    constructionOrder(): readonly string[] {
        const seen = new Set<string>(), order: string[] = [];
        const visit = (id: string) => { if (seen.has(id))
            return; seen.add(id); for (const dep of this.#registry.component(id).dependencies)
            visit(dep); order.push(id); };
        for (const c of this.#definition.manifest.components)
            visit(c.id);
        return Object.freeze(order);
    }
}
