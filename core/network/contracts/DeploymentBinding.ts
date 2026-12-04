import type { DeploymentPlatform } from '../constants/DeploymentPlatform.js';
/** Only process placement is implemented in this metadata profile. */
export interface DeploymentBinding {
    readonly id: string;
    readonly platform: DeploymentPlatform;
}
