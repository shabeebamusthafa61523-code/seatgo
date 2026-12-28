/** Stands in for a network call until the API exists: adds latency and fails when offline. */
export async function mockRequest<T>(handler: () => T, delayMs = 500): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, delayMs))
  if (!navigator.onLine) throw new Error('You appear to be offline. Check your connection.')
  return handler()
}

export function readStorage<T>(key: string): T | null {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : null
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error('Could not save. Browser storage is full or blocked.')
  }
}
