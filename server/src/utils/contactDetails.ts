/** Digits of any script, such as Malayalam or full-width ones, as 0 to 9. */
function toPlainDigits(text: string): string {
  return text.normalize('NFKC').replace(/\p{Nd}/gu, (digit) => {
    // Unicode keeps each script's ten digits together, starting from zero.
    let zero = digit.codePointAt(0)!
    while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && digit.codePointAt(0)! - zero < 9) zero -= 1
    return String(digit.codePointAt(0)! - zero)
  })
}

const MOBILE = /^(?:0091|91|0)?[6-9]\d{9}$/
const LANDLINE = /^0\d{9,10}$/

/** Looks for a phone number however it is spaced, without tripping over sizes and weights. */
function hasPhoneNumber(text: string): boolean {
  for (const [run] of text.matchAll(/\d(?:[\s().+-]{0,3}\d)+/g)) {
    const groups = run.split(/\D+/)
    for (let start = 0; start < groups.length; start += 1) {
      let digits = ''
      for (let end = start; end < groups.length && digits.length < 14; end += 1) {
        digits += groups[end]
        if (MOBILE.test(digits) || LANDLINE.test(digits)) return true
      }
    }
  }
  return false
}

/**
 * Whether text holds a phone number, an email or payment address, or a link. Catches what people
 * type without thinking, not someone who is determined to hide it.
 */
export function hasContactDetails(value: string): boolean {
  const text = toPlainDigits(value)
  return (
    hasPhoneNumber(text) ||
    /[\w.+-]@[a-z]/i.test(text) ||
    /https?:|www\.|\b(?:wa|t)\.me\b|\b[\w-]+\.(?:com|in|net|org)\b/i.test(text)
  )
}
