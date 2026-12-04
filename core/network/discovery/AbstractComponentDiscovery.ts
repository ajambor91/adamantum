import type { ComponentInstance } from '../contracts/ComponentInstance.js';
export abstract class AbstractComponentDiscovery {
    abstract discover(component: string): Promise<readonly ComponentInstance[]>;
}
