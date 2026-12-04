/** The v1 subset implemented by the minimal, inline runtime. */
export type JsonValue = null | boolean | number | string | readonly JsonValue[] | {
  readonly [key: string]: JsonValue;
};
