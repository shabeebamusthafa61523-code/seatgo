import { getPlace } from '@/data/places'
import { today } from '@/lib/date'
import { formatRupees } from '@/lib/format'
import type { DrivingLicence } from '@/types/driver'
import type {
  ComplaintCategory,
  District,
  GoodsArea,
  GoodsBooking,
  GoodsDocument,
  GoodsDocumentKind,
  GoodsPrice,
  GoodsProvider,
  GoodsStatus,
  GoodsType,
  GoodsVehicle,
  OperatingAreas,
} from '@/types/goods'

/** IDs match server/src/data/goods.ts. */
export const DISTRICTS: { id: District; name: string }[] = [
  { id: 'alappuzha', name: 'Alappuzha' },
  { id: 'ernakulam', name: 'Ernakulam' },
  { id: 'idukki', name: 'Idukki' },
  { id: 'kannur', name: 'Kannur' },
  { id: 'kasaragod', name: 'Kasaragod' },
  { id: 'kollam', name: 'Kollam' },
  { id: 'kottayam', name: 'Kottayam' },
  { id: 'kozhikode', name: 'Kozhikode' },
  { id: 'malappuram', name: 'Malappuram' },
  { id: 'palakkad', name: 'Palakkad' },
  { id: 'pathanamthitta', name: 'Pathanamthitta' },
  { id: 'thiruvananthapuram', name: 'Thiruvananthapuram' },
  { id: 'thrissur', name: 'Thrissur' },
  { id: 'wayanad', name: 'Wayanad' },
]

/** For example "Malappuram district, Kochi". */
export function describeAreas({ operatingDistricts, operatingPlaces }: OperatingAreas): string {
  return [
    ...DISTRICTS.filter(({ id }) => operatingDistricts.includes(id)).map(
      ({ name }) => `${name} district`,
    ),
    ...operatingPlaces.map((id) => getPlace(id).name),
  ].join(', ')
}

export const formatLoad = (kg: number) => `${kg.toLocaleString('en-IN')} kg`

/** The paper that counts for a vehicle: the newest one that still describes it. */
export function findVehicleDocument(
  documents: GoodsDocument[],
  vehicle: GoodsVehicle,
  kind: GoodsDocumentKind,
): GoodsDocument | undefined {
  // Newest first, as the API sends them.
  return documents.find(
    (document) =>
      document.goodsVehicleId === vehicle.id &&
      document.kind === kind &&
      // A registration document covers one number plate.
      (kind !== 'vehicle_registration' || document.documentNumber === vehicle.registration),
  )
}

export function findLicenceDocument(
  documents: GoodsDocument[],
  licence: DrivingLicence | null,
): GoodsDocument | undefined {
  if (!licence) return undefined
  return documents.find(
    ({ kind, documentNumber }) => kind === 'driving_licence' && documentNumber === licence.number,
  )
}

const isSent = (document: GoodsDocument | undefined) =>
  document !== undefined && document.status !== 'rejected'

/** What a provider needs before asking to be verified. The API checks the same things. */
export function getGoodsSteps(
  provider: GoodsProvider,
  vehicles: GoodsVehicle[],
  documents: GoodsDocument[],
): { label: string; done: boolean }[] {
  const { licence, operatingDistricts, operatingPlaces } = provider
  return [
    { label: 'Operating areas', done: operatingDistricts.length + operatingPlaces.length > 0 },
    { label: 'Licence details', done: licence !== null && licence.expiresOn >= today() },
    { label: 'Licence document', done: isSent(findLicenceDocument(documents, licence)) },
    { label: 'Goods vehicle', done: vehicles.length > 0 },
    {
      label: 'Vehicle RC and insurance',
      done: vehicles.some(
        (vehicle) =>
          isSent(findVehicleDocument(documents, vehicle, 'vehicle_registration')) &&
          isSent(findVehicleDocument(documents, vehicle, 'insurance')),
      ),
    },
  ]
}

export const isInsuranceOver = ({ status, insuredUntil }: GoodsVehicle) =>
  status === 'approved' && (!insuredUntil || insuredUntil < today())

export const GOODS_STATUS_LABELS: Record<GoodsStatus, string> = {
  requested: 'Waiting for a driver',
  quotation_pending: 'Waiting for quotes',
  quotation_received: 'Quotes received',
  confirmed: 'Confirmed',
  driver_assigned: 'Driver assigned',
  driver_arrived: 'Driver at pickup',
  goods_picked_up: 'Goods picked up',
  in_transit: 'On the way',
  delivered: 'Delivered',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

/** IDs match server/src/data/goods.ts. */
export const GOODS_TYPE_LABELS: Record<GoodsType, string> = {
  furniture: 'Furniture',
  household_items: 'Household items',
  electronics: 'Electronics',
  business_goods: 'Business goods',
  construction_materials: 'Construction materials',
  agricultural_products: 'Agricultural products',
  parcels: 'Parcels',
  other: 'Other goods',
}

export const COMPLAINT_LABELS: Record<ComplaintCategory, string> = {
  safety: 'Safety',
  behaviour: 'Behaviour',
  vehicle: 'Vehicle',
  fare: 'Price',
  goods_damage: 'Damaged goods',
  delivery: 'Delivery',
  other: 'Something else',
}

export const getAreaName = ({ place, locality }: GoodsArea) =>
  place ? getPlace(place).name : locality

export const getDistrictName = (district: District | undefined) =>
  DISTRICTS.find(({ id }) => id === district)?.name

/** Never shows an estimate as if it were agreed. */
export function describePrice(price: GoodsPrice): string {
  if (price.kind === 'confirmed') return formatRupees(price.total)
  if (price.kind === 'estimated') return `About ${formatRupees(price.total)}`
  return 'Price by quote'
}

/** Pickups are planned in Indian time, wherever the person looking at them is. */
export const formatDateTime = (timestamp: number) =>
  new Date(timestamp).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

/** Customers can stop a booking until the goods are on the vehicle. */
const CAN_CANCEL: GoodsStatus[] = [
  'requested',
  'quotation_pending',
  'quotation_received',
  'confirmed',
  'driver_assigned',
  'driver_arrived',
]
export const canCancelGoods = ({ status }: GoodsBooking) => CAN_CANCEL.includes(status)

export const isFinished = (status: GoodsStatus) => status === 'completed' || status === 'cancelled'

export function describeGoods({
  goods,
  loadingAssistance,
  unloadingAssistance,
}: Pick<GoodsBooking, 'goods' | 'loadingAssistance' | 'unloadingAssistance'>): [string, string][] {
  const { type, weightKg, itemCount, dimensions } = goods
  const items: [string, string][] = [
    ['Type', GOODS_TYPE_LABELS[type]],
    ['Weight', formatLoad(weightKg)],
    ['Items', itemCount.toLocaleString('en-IN')],
  ]
  if (dimensions) {
    const { lengthCm, widthCm, heightCm } = dimensions
    items.push(['Size', `${lengthCm} × ${widthCm} × ${heightCm} cm`])
  }
  items.push(
    ['Loading help', loadingAssistance ? 'Asked for' : 'Not needed'],
    ['Unloading help', unloadingAssistance ? 'Asked for' : 'Not needed'],
  )
  return items
}

export const describePickupTime = ({ timing, pickupAt }: Pick<GoodsBooking, 'timing' | 'pickupAt'>) =>
  timing === 'immediate' ? 'As soon as possible' : formatDateTime(pickupAt)
