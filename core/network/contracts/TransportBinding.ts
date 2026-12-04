import type { TransportCapabilities } from '../../transport/TransportCapabilities.js';
import type { NetworkProfile } from '../constants/NetworkProfile.js';
import type { NetworkTransport } from '../constants/NetworkTransport.js';
export interface TransportBinding {
    readonly id: string;
    readonly transport: NetworkTransport;
    readonly profile: NetworkProfile;
    readonly endpointRef: string;
    readonly capabilities: TransportCapabilities;
}
