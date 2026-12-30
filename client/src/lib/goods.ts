import { getPlace } from '@/data/places'
import { today } from '@/lib/date'
import type { DrivingLicence } from '@/types/driver'
import type {
  District,
  GoodsDocument,
  GoodsDocumentKind,
  GoodsProvider,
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
