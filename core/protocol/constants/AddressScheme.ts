export const AddressScheme = Object.freeze({
  Service: 'service://', Gateway: 'gateway://', System: 'system://', Client: 'client://', Topic: 'topic://',
} as const);
export type AddressScheme = typeof AddressScheme[keyof typeof AddressScheme];
export const AddressLimits = Object.freeze({ MaxLength: 256 });
