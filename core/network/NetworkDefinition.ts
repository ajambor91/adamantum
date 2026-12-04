import type { NetworkManifest } from './contracts/NetworkManifest.js';
import type { DeploymentManifest } from './contracts/DeploymentManifest.js';
import { NetworkManifestValidator } from './validators/NetworkManifestValidator.js';
import { DeploymentManifestValidator } from './validators/DeploymentManifestValidator.js';
import { TopologyValidator } from './validators/TopologyValidator.js';
export class NetworkDefinition {
    readonly manifest: NetworkManifest;
    readonly deployment: DeploymentManifest;
    constructor(logical: unknown, physical: unknown) {
        this.manifest = new NetworkManifestValidator().parse(logical);
        this.deployment = new DeploymentManifestValidator().parse(physical);
        new TopologyValidator().validate(this.manifest, this.deployment);
        Object.freeze(this);
    }
}
