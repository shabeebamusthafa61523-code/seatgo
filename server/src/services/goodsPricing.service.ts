import { STARTING_CATEGORIES } from '../data/goods.js'
import { measureRoute, PLACES, type PlaceId } from '../data/places.js'
import type { GoodsEstimate } from '../models/GoodsBooking.js'
import {
  GoodsVehicleCategoryModel,
  type GoodsVehicleCategoryDocument,
} from '../models/GoodsVehicleCategory.js'
import { AppError } from '../utils/AppError.js'
import { inTransaction } from '../utils/transaction.js'
import type {
  CreateCategoryInput,
  EstimateInput,
  UpdateCategoryInput,
} from '../validators/goods.validators.js'
import { recordAudit } from './audit.service.js'

/** A pin further from the chosen town makes the distance between towns misleading. */
const MAX_PIN_DISTANCE_KM = 25
const EARTH_RADIUS_KM = 6378.1

export function toCategoryView(category: GoodsVehicleCategoryDocument) {
  const { key, name, description, maxLoadKg, isActive, sortOrder, pricing } = category
  return {
    key,
    name,
    description,
    maxLoadKg,
    isActive,
    sortOrder,
    pricing: pricing && {
      baseFare: pricing.baseFare,
      includedKm: pricing.includedKm,
      perKm: pricing.perKm,
      minimumFare: pricing.minimumFare,
    },
    loadingCharge: category.loadingCharge,
    unloadingCharge: category.unloadingCharge,
  }
}

export async function listCategories(onlyActive: boolean) {
  const categories = await GoodsVehicleCategoryModel.find(onlyActive ? { isActive: true } : {}).sort({
    sortOrder: 1,
    name: 1,
  })
  return categories.map(toCategoryView)
}

export async function findActiveCategory(key: string) {
  const category = await GoodsVehicleCategoryModel.findOne({ key, isActive: true })
  if (!category) throw new AppError(409, 'This type of vehicle is not available.')
  return category
}

export function assertLoad(category: GoodsVehicleCategoryDocument, weightKg: number, path: string) {
  if (category.maxLoadKg === undefined || weightKg <= category.maxLoadKg) return
  const message = `${category.name} carries at most ${category.maxLoadKg} kg`
  throw new AppError(400, message, [{ path, message }])
}

/** Adds the starting categories that are missing. Never changes one that exists. */
export async function addStartingCategories(): Promise<number> {
  const { upsertedCount } = await GoodsVehicleCategoryModel.bulkWrite(
    STARTING_CATEGORIES.map((category, index) => ({
      updateOne: {
        filter: { key: category.key },
        update: { $setOnInsert: { ...category, sortOrder: (index + 1) * 10 } },
        upsert: true,
      },
    })),
  )
  return upsertedCount
}

export async function createCategory(adminId: string, input: CreateCategoryInput) {
  const fields = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== null))
  const category = await inTransaction(async (session) => {
    if (await GoodsVehicleCategoryModel.exists({ key: input.key }).session(session)) {
      throw new AppError(409, 'There is already a category with this key.')
    }
    const [created] = await GoodsVehicleCategoryModel.create([fields], { session })
    await recordAudit(
      {
        admin: adminId,
        action: 'goods_category.created',
        target: created!._id,
        summary: input.name,
        reason: JSON.stringify(fields),
      },
      session,
    )
    return created!
  })
  return toCategoryView(category)
}

export async function updateCategory(adminId: string, key: string, changes: UpdateCategoryInput) {
  const category = await inTransaction(async (session) => {
    const category = await GoodsVehicleCategoryModel.findOne({ key }).session(session)
    if (!category) throw new AppError(404, 'Category not found')
    const before = toCategoryView(category)
    for (const [field, value] of Object.entries(changes)) category.set(field, value ?? undefined)
    await category.save({ session })
    const fields = Object.keys(changes) as (keyof UpdateCategoryInput)[]
    await recordAudit(
      {
        admin: adminId,
        action: 'goods_category.updated',
        target: category._id,
        summary: category.name,
        // Rates decide what people pay, so the old values are kept too.
        reason: fields
          .map((field) => `${field}: ${JSON.stringify(before[field] ?? null)} to ${JSON.stringify(changes[field])}`)
          .join('; '),
      },
      session,
    )
    return category
  })
  return toCategoryView(category)
}

/* Fares */

type Area = EstimateInput['pickup']
export type FareResult =
  | { status: 'estimated'; estimate: GoodsEstimate }
  | { status: 'quotation_required'; reason: string }

function isPinFar(place: PlaceId, pin: Area['pin']): boolean {
  if (!pin) return false
  const radians = (degrees: number) => (degrees * Math.PI) / 180
  const [lng, lat] = PLACES[place].coordinates
  const a =
    Math.sin(radians(pin.lat - lat) / 2) ** 2 +
    Math.cos(radians(lat)) * Math.cos(radians(pin.lat)) * Math.sin(radians(pin.lng - lng) / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a)) > MAX_PIN_DISTANCE_KM
}

/** Uses only the admin's rates and known distances. Says so when either is missing. */
export function calculateFare(
  category: GoodsVehicleCategoryDocument,
  { pickup, delivery, loadingAssistance, unloadingAssistance }: Omit<EstimateInput, 'weightKg' | 'vehicleCategory'>,
): FareResult {
  const needsQuote = (reason: string): FareResult => ({ status: 'quotation_required', reason })
  const { pricing } = category

  if (!pricing) return needsQuote('There is no set price for this vehicle yet.')
  if (!pickup.place || !delivery.place) {
    return needsQuote('We only know the distance between the listed towns.')
  }
  if (pickup.place === delivery.place) {
    return needsQuote('We cannot measure distances within one town.')
  }
  if (isPinFar(pickup.place, pickup.pin) || isPinFar(delivery.place, delivery.pin)) {
    return needsQuote('The pinned position is too far from the chosen town.')
  }
  if (
    (loadingAssistance && category.loadingCharge === undefined) ||
    (unloadingAssistance && category.unloadingCharge === undefined)
  ) {
    return needsQuote('There is no set price for loading or unloading help yet.')
  }

  const { distanceKm } = measureRoute([pickup.place, delivery.place])
  const byDistance = pricing.baseFare + Math.max(0, distanceKm - pricing.includedKm) * pricing.perKm
  const vehicleFare = Math.round(Math.max(pricing.minimumFare, byDistance))
  const loadingCharge = loadingAssistance ? category.loadingCharge! : 0
  const unloadingCharge = unloadingAssistance ? category.unloadingCharge! : 0
  return {
    status: 'estimated',
    estimate: {
      distanceKm,
      vehicleFare,
      loadingCharge,
      unloadingCharge,
      total: vehicleFare + loadingCharge + unloadingCharge,
    },
  }
}
