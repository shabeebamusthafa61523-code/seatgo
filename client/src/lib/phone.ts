const GAP = '[\\s\\(\\)\\.\\-]*'

/**
 * For the `pattern` of a phone field. Allows the same ways of writing an Indian mobile number as
 * the API, which stores them all in one form.
 */
export const PHONE_PATTERN = `${GAP}(?:(?:\\+|00)?91|0)?${GAP}[6-9]${`${GAP}[0-9]`.repeat(9)}${GAP}`

export const PHONE_TITLE = 'Enter a 10-digit Indian mobile number'

/** Compares numbers however they are written. */
export function isSamePhone(a: string, b: string): boolean {
  const lastTen = (phone: string) => phone.replace(/\D/g, '').slice(-10)
  return lastTen(a) === lastTen(b)
}
