export type Values = Record<string, unknown>

/** Reads "pricing.perKm" from nested values. */
export function getIn(values: Values, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((value, key) => (value as Values | undefined)?.[key], values)
}

export function setIn(values: Values, path: string, value: unknown): Values {
  const [key = '', ...rest] = path.split('.')
  if (rest.length === 0) return { ...values, [key]: value }
  return { ...values, [key]: setIn((values[key] ?? {}) as Values, rest.join('.'), value) }
}
