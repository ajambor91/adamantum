import { DeploymentPlatform } from '../constants/DeploymentPlatform.js';
import { exactKeys, identifier, jsonObject } from '../../protocol/validators/validationHelpers.js';
import { JsonValidator } from '../../protocol/validators/JsonValidator.js';
import { ConfigurationError } from '../../protocol/exceptions/ConfigurationError.js';
import { NetworkLimits } from '../constants/NetworkLimits.js';
import { NetworkProfile } from '../constants/NetworkProfile.js';
import { NetworkTransport } from '../constants/NetworkTransport.js';
import type { DeploymentManifest } from '../contracts/DeploymentManifest.js';
import { array, choice, fail, unique } from './networkValidation.js';
export class DeploymentManifestValidator {
    parse(input: unknown): DeploymentManifest {
        try {
            const value = jsonObject(new JsonValidator({ maxMessageBytes: NetworkLimits.MaxBytes, maxJsonDepth: NetworkLimits.MaxDepth }).parse(input));
            exactKeys(value, ['deployments', 'instances', 'bindings', 'routes']);
            const deployments = array(value.deployments, 'deployments').map(input => { const d = jsonObject(input); exactKeys(d, ['id', 'platform']); return Object.freeze({ id: identifier(d.id), platform: choice(d.platform, DeploymentPlatform, 'deployment platform') }); });
            const instances = array(value.instances, 'instances', NetworkLimits.MaxInstances).map(input => { const i = jsonObject(input); exactKeys(i, ['id', 'component', 'deployment']); return Object.freeze({ id: identifier(i.id), component: identifier(i.component), deployment: identifier(i.deployment) }); });
            const bindings = array(value.bindings, 'bindings').map(input => {
                const b = jsonObject(input);
                exactKeys(b, ['id', 'transport', 'profile', 'endpointRef', 'capabilities']);
                const c = jsonObject(b.capabilities);
                exactKeys(c, ['request', 'send', 'durable']);
                if (c.request !== true || typeof c.send !== 'boolean' || c.durable !== false)
                    fail('Unsupported network capability');
                return Object.freeze({ id: identifier(b.id), transport: choice(b.transport, NetworkTransport, 'transport'), profile: choice(b.profile, NetworkProfile, 'network profile'), endpointRef: identifier(b.endpointRef), capabilities: Object.freeze({ request: true, send: c.send, durable: false }) });
            });
            const routes = array(value.routes, 'routes').map(input => { const r = jsonObject(input); exactKeys(r, ['sourceInstance', 'connection', 'targetInstance', 'binding']); return Object.freeze({ sourceInstance: identifier(r.sourceInstance), connection: identifier(r.connection), targetInstance: identifier(r.targetInstance), binding: identifier(r.binding) }); });
            unique(deployments, x => x.id, 'deployment');
            unique(instances, x => x.id, 'instance');
            unique(bindings, x => x.id, 'binding');
            unique(routes, x => JSON.stringify([x.sourceInstance, x.connection]), 'instance route');
            return Object.freeze({ deployments: Object.freeze(deployments), instances: Object.freeze(instances), bindings: Object.freeze(bindings), routes: Object.freeze(routes) });
        }
        catch {
            throw new ConfigurationError('Invalid deployment manifest');
        }
    }
}
