import { exactKeys, identifier, jsonObject, positiveInteger } from '../../protocol/validators/validationHelpers.js';
import { JsonValidator } from '../../protocol/validators/JsonValidator.js';
import { ConfigurationError } from '../../protocol/exceptions/ConfigurationError.js';
import { NetworkLimits } from '../constants/NetworkLimits.js';
import { NetworkProfile } from '../constants/NetworkProfile.js';
import type { NetworkManifest } from '../contracts/NetworkManifest.js';
import { ComponentDefinitionValidator } from './ComponentDefinitionValidator.js';
import { array, choice, fail, unique } from './networkValidation.js';
export class NetworkManifestValidator {
    parse(input: unknown): NetworkManifest {
        try {
            const value = jsonObject(new JsonValidator({ maxMessageBytes: NetworkLimits.MaxBytes, maxJsonDepth: NetworkLimits.MaxDepth }).parse(input));
            exactKeys(value, ['id', 'version', 'trustDomains', 'components', 'connections']);
            const trustDomains = array(value.trustDomains, 'trust domains').map(input => { const domain = jsonObject(input); exactKeys(domain, ['id']); return Object.freeze({ id: identifier(domain.id) }); });
            const components = array(value.components, 'components', NetworkLimits.MaxComponents).map(input => new ComponentDefinitionValidator().parse(input));
            if (!components.length || !trustDomains.length)
                fail('Components and trust domains are required');
            const connections = array(value.connections, 'connections', NetworkLimits.MaxConnections).map(input => {
                const edge = jsonObject(input);
                exactKeys(edge, ['id', 'source', 'target', 'operation', 'version', 'profile']);
                return Object.freeze({ id: identifier(edge.id), source: identifier(edge.source), target: identifier(edge.target), operation: identifier(edge.operation), version: positiveInteger(edge.version, 'operation version'), profile: choice(edge.profile, NetworkProfile, 'network profile') });
            });
            unique(trustDomains, x => x.id, 'trust domain');
            unique(components, x => x.id, 'component');
            unique(components, x => x.address, 'address');
            unique(connections, x => x.id, 'connection');
            unique(connections, x => JSON.stringify([x.source, x.target, x.operation, x.version]), 'connection contract');
            return Object.freeze({ id: identifier(value.id), version: identifier(value.version), trustDomains: Object.freeze(trustDomains), components: Object.freeze(components), connections: Object.freeze(connections) });
        }
        catch {
            throw new ConfigurationError('Invalid logical network manifest');
        }
    }
}
