export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}

export function pluralize(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
