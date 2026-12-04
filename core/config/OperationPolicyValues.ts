export const OperationPolicyValues = Object.freeze({
  Access: Object.freeze({Public: 'public', Authenticated: 'authenticated', Authorized: 'authorized', System: 'system'} as const),
  Signing: Object.freeze({None: 'none', AuthorizationJwt: 'authorization-jwt'} as const),
  Delivery: Object.freeze({Direct: 'direct', Queued: 'queued'} as const),
  Persistence: Object.freeze({None: 'none', Metadata: 'metadata', Reliable: 'reliable'} as const),
  Response: Object.freeze({Inline: 'inline', Egress: 'egress'} as const),
});
