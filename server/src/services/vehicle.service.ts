import type { ClientSession } from 'mongoose'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { RideModel } from '../models/Ride.js'
import { VehicleModel, type VehicleDocument } from '../models/Vehicle.js'
import { AppError } from '../utils/AppError.js'
import { formatDateTime } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type { VehicleInput } from '../validators/driver.validators.js'

function toVehicleView(vehicle: VehicleDocument) {
  return {
    id: vehicle.id as string,
    type: vehicle.vehicleType,
    model: vehicle.vehicleModel,
    registration: vehicle.registration,
    colour: vehicle.colour,
    capacity: vehicle.capacity,
    photos: vehicle.photos,
    isApproved: vehicle.isApproved,
  }
}

const toFields = ({ type, model, ...rest }: VehicleInput) => ({
  ...rest,
  vehicleType: type,
  vehicleModel: model,
})

async function assertUnusedRegistration(driver: string, registration: string, ownId?: string) {
  const duplicate = await VehicleModel.exists({ driver, registration, _id: { $ne: ownId } })
  if (duplicate) {
    throw new AppError(409, 'You have already added a vehicle with this registration number.')
  }
}

export async function findVehicle(
  driver: string,
  id: string,
  session: ClientSession | null = null,
): Promise<VehicleDocument> {
  const vehicle = await VehicleModel.findOne({ _id: id, driver }).session(session)
  if (!vehicle) throw new AppError(404, 'Vehicle not found')
  return vehicle
}

export async function listVehicles(driver: string) {
  const vehicles = await VehicleModel.find({ driver }).sort({ createdAt: 1 })
  return vehicles.map(toVehicleView)
}

export async function addVehicle(driver: string, input: VehicleInput) {
  await assertUnusedRegistration(driver, input.registration)
  return toVehicleView(await VehicleModel.create({ ...toFields(input), driver }))
}

export async function updateVehicle(driver: string, id: string, input: VehicleInput) {
  const vehicle = await findVehicle(driver, id)
  await assertUnusedRegistration(driver, input.registration, id)

  const openRide = await RideModel.findOne({
    vehicle: id,
    status: { $in: ['scheduled', 'active'] },
    totalSeats: { $gt: input.capacity },
  })
  if (openRide) {
    throw new AppError(
      409,
      `Your ride on ${formatDateTime(openRide.departureAt)} uses ${openRide.totalSeats} seats. Finish or cancel it before lowering the capacity.`,
    )
  }

  // An approval covers one number plate. Written in one step, so an approval of the old plate that
  // arrives at the same moment cannot carry over to the new one.
  const isNewPlate = vehicle.registration !== input.registration
  const updated = await VehicleModel.findOneAndUpdate(
    { _id: id, driver, registration: vehicle.registration },
    { $set: { ...toFields(input), ...(isNewPlate && { isApproved: false }) } },
    { returnDocument: 'after', runValidators: true },
  )
  if (!updated) throw new AppError(409, 'This vehicle just changed. Refresh and try again.')
  return toVehicleView(updated)
}

/** Finished rides keep their own copy of the details. Documents stay as a record of the checks. */
export async function deleteVehicle(driver: string, id: string): Promise<void> {
  await inTransaction(async (session) => {
    // Publishing a ride writes here too, so a new ride cannot slip in with this vehicle.
    await DriverProfileModel.updateOne(
      { user: driver },
      { $inc: { scheduleRevision: 1 } },
      { session },
    )
    await findVehicle(driver, id, session)
    const openRide = await RideModel.findOne({
      vehicle: id,
      status: { $in: ['scheduled', 'active'] },
    }).session(session)
    if (openRide) {
      throw new AppError(
        409,
        `Your ride on ${formatDateTime(openRide.departureAt)} uses this vehicle. Finish or cancel it first.`,
      )
    }
    await VehicleModel.deleteOne({ _id: id, driver }, { session })
  })
}
