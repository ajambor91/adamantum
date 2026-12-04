export const DeploymentPlatform = Object.freeze({ Process: 'process' } as const);
export type DeploymentPlatform = typeof DeploymentPlatform[keyof typeof DeploymentPlatform];
