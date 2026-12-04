import type { ComponentDefinition } from './ComponentDefinition.js';
/** Projection omits a peer's private resource/dependency and operation declarations. */
export type ComponentPeer = Pick<ComponentDefinition, 'id' | 'address' | 'role' | 'trustDomain'>;
