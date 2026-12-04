export const NetworkProfile = Object.freeze({ LocalPublicV1: 'local-public-v1' } as const);
export type NetworkProfile = typeof NetworkProfile[keyof typeof NetworkProfile];
