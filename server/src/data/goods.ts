import type { PlaceId } from './places.js'

export const GOODS_TYPES = [
  'furniture',
  'household_items',
  'electronics',
  'business_goods',
  'construction_materials',
  'agricultural_products',
  'parcels',
  'other',
] as const
export type GoodsType = (typeof GOODS_TYPES)[number]

/** Used to match pickups with drivers, so that towns outside the listed ones work too. */
export const DISTRICTS = [
  'alappuzha',
  'ernakulam',
  'idukki',
  'kannur',
  'kasaragod',
  'kollam',
  'kottayam',
  'kozhikode',
  'malappuram',
  'palakkad',
  'pathanamthitta',
  'thiruvananthapuram',
  'thrissur',
  'wayanad',
] as const
export type District = (typeof DISTRICTS)[number]

export const PLACE_DISTRICTS: Record<PlaceId, District> = {
  perinthalmanna: 'malappuram',
  manjeri: 'malappuram',
  malappuram: 'malappuram',
  kozhikode: 'kozhikode',
  kochi: 'ernakulam',
  thrissur: 'thrissur',
}

/**
 * The categories SeatGo starts with. Only a starting point: categories live in the database, where
 * admins change and add them. Load limits and prices are left empty for an admin to decide.
 */
export const STARTING_CATEGORIES = [
  { key: 'three-wheeler', name: 'Three-wheeler cargo vehicle' },
  { key: 'mini-truck', name: 'Tata Ace / Mini Truck' },
  { key: 'pickup-truck', name: 'Pickup Truck' },
  { key: 'light-commercial', name: '407 / Light Commercial Vehicle' },
  { key: 'medium-truck', name: 'Medium Goods Truck' },
  { key: 'large-truck', name: 'Large Goods Truck' },
]
