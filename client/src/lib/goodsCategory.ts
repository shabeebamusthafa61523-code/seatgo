import type { AdminGoodsCategory, GoodsCategoryFields } from '@/types/adminGoods'

const MAX_KEY = 40

/** The permanent ID of a new category, such as "pickup-truck". Empty when the name has no Latin letters. */
export const toCategoryKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_KEY)
    .replace(/^-+|-+$/g, '')

const toFields = (category: AdminGoodsCategory): GoodsCategoryFields => ({
  name: category.name,
  description: category.description,
  isActive: category.isActive,
  sortOrder: category.sortOrder,
  maxLoadKg: category.maxLoadKg ?? null,
  pricing: category.pricing ?? null,
  loadingCharge: category.loadingCharge ?? null,
  unloadingCharge: category.unloadingCharge ?? null,
})

const isSame = (a: unknown, b: unknown): boolean => {
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b
  const [left, right] = [a, b] as Record<string, unknown>[]
  return Object.keys(left!).every((key) => left![key] === right![key])
}

/**
 * Only what the admin changed. Sending the rest would fill the audit log with changes that are
 * none, and undo what another admin changed in the meantime.
 */
export function getCategoryChanges(
  category: AdminGoodsCategory,
  next: GoodsCategoryFields,
): Partial<GoodsCategoryFields> {
  const current = toFields(category)
  return Object.fromEntries(
    Object.entries(next).filter(([name, value]) => !isSame(current[name as keyof typeof current], value)),
  )
}
