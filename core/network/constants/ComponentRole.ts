export const ComponentRole = Object.freeze({ Service: 'service', Router: 'router', Gateway: 'gateway', ConnectionManager: 'connection-manager', Auth: 'auth', Security: 'security', Client: 'client' } as const);
export type ComponentRole = typeof ComponentRole[keyof typeof ComponentRole];
