export const NetworkTransport = Object.freeze({ Memory: 'memory', Http: 'http', WebSocket: 'websocket' } as const);
export type NetworkTransport = typeof NetworkTransport[keyof typeof NetworkTransport];
