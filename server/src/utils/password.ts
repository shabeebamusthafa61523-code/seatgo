import argon2 from 'argon2'

/** Argon2id with the library's recommended settings. */
export const hashPassword = (password: string) => argon2.hash(password)

let decoyHash: Promise<string> | undefined

/**
 * Checks a password. Without a hash, meaning no such account, it does the same amount of work
 * and fails, so response times do not reveal which accounts exist.
 */
export async function verifyPassword(hash: string | undefined, password: string): Promise<boolean> {
  decoyHash ??= hashPassword('decoy')
  const matches = await argon2.verify(hash ?? (await decoyHash), password)
  return hash !== undefined && matches
}
