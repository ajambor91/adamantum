export const MessageType = Object.freeze({ Request: 'REQUEST', Response: 'RESPONSE', Error: 'ERROR' } as const);
export type MessageType = typeof MessageType[keyof typeof MessageType];
