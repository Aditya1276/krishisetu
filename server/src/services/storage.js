import mongoose from 'mongoose'
import StorageBooking from '../models/StorageBooking.js'
import StorageProperty from '../models/StorageProperty.js'

function storageError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode })
}

export function monthRange(startMonth, months) {
  const [year, month] = startMonth.split('-').map(Number)
  const startDate = new Date(Date.UTC(year, month - 1, 1))
  const endDate = new Date(Date.UTC(year, month - 1 + months, 1))
  return { startDate, endDate }
}

function overlappingBookingFilter(propertyId, startDate, endDate, exceptBookingId) {
  return {
    ...(propertyId ? { propertyId } : {}),
    status: 'APPROVED',
    startDate: { $lt: endDate },
    endDate: { $gt: startDate },
    ...(exceptBookingId ? { _id: { $ne: exceptBookingId } } : {}),
  }
}

export async function searchStorageProperties(filters) {
  const filter = { status: 'ACTIVE' }
  if (filters.propertyType) filter.propertyType = filters.propertyType
  for (const field of ['district', 'taluka']) {
    if (filters[field]) {
      filter[`location.${field}`] = {
        $regex: filters[field].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        $options: 'i',
      }
    }
  }
  if (filters.minCapacityKg !== undefined) filter.capacityKg = { $gte: filters.minCapacityKg }
  if (filters.minMonthlyRentRupees !== undefined || filters.maxMonthlyRentRupees !== undefined) {
    filter.monthlyRentPaise = {}
    if (filters.minMonthlyRentRupees !== undefined) {
      filter.monthlyRentPaise.$gte = Math.round(filters.minMonthlyRentRupees * 100)
    }
    if (filters.maxMonthlyRentRupees !== undefined) {
      filter.monthlyRentPaise.$lte = Math.round(filters.maxMonthlyRentRupees * 100)
    }
  }

  if (filters.startMonth && filters.months) {
    const { startDate, endDate } = monthRange(filters.startMonth, filters.months)
    const unavailablePropertyIds = await StorageBooking.find(
      overlappingBookingFilter(null, startDate, endDate),
    )
      .select('propertyId')
      .lean()
    const unavailableIds = unavailablePropertyIds.map((booking) => booking.propertyId)
    if (unavailableIds.length) filter._id = { $nin: unavailableIds }
  }

  const { page, limit } = filters
  const [properties, total] = await Promise.all([
    StorageProperty.find(filter)
      .sort({ monthlyRentPaise: 1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('ownerId', 'name'),
    StorageProperty.countDocuments(filter),
  ])
  return { properties, total, page, limit }
}

export async function createStorageBooking({ propertyId, farmerId, input }) {
  const { startDate, endDate } = monthRange(input.startMonth, input.months)
  const session = await mongoose.startSession()
  let booking
  try {
    await session.withTransaction(async () => {
      const property = await StorageProperty.findOneAndUpdate(
        { _id: propertyId, status: 'ACTIVE' },
        { $inc: { availabilityVersion: 1 } },
        { session, returnDocument: 'after' },
      )
      if (!property) throw storageError(404, 'Active storage property not found')
      if (input.requiredCapacityKg > property.capacityKg) {
        throw storageError(400, 'Required capacity exceeds this property capacity')
      }
      const existingBooking = await StorageBooking.exists(
        overlappingBookingFilter(property._id, startDate, endDate),
      ).session(session)
      if (existingBooking) {
        throw storageError(409, 'This property is already booked for part of that period')
      }

      ;[booking] = await StorageBooking.create(
        [
          {
            propertyId: property._id,
            farmerId,
            ownerId: property.ownerId,
            startDate,
            endDate,
            months: input.months,
            requiredCapacityKg: input.requiredCapacityKg,
            monthlyRentPaise: property.monthlyRentPaise,
            message: input.message,
          },
        ],
        { session },
      )
    })
  } finally {
    await session.endSession()
  }
  return booking
}

export async function decideStorageBooking({ bookingId, ownerId, decision, response }) {
  const session = await mongoose.startSession()
  let updatedBooking
  try {
    await session.withTransaction(async () => {
      const booking = await StorageBooking.findById(bookingId).session(session)
      if (!booking || !booking.ownerId.equals(ownerId)) {
        throw storageError(404, 'Storage booking request not found')
      }
      if (booking.status !== 'PENDING') {
        throw storageError(409, 'This storage request has already been decided')
      }

      const property = await StorageProperty.findOneAndUpdate(
        { _id: booking.propertyId, ownerId, status: 'ACTIVE' },
        { $inc: { availabilityVersion: 1 } },
        { session, returnDocument: 'after' },
      )
      if (!property) throw storageError(409, 'This storage property is no longer available')

      if (decision === 'APPROVED') {
        if (booking.requiredCapacityKg > property.capacityKg) {
          throw storageError(409, 'The property capacity is now below the requested storage amount')
        }
        const conflict = await StorageBooking.exists(
          overlappingBookingFilter(property._id, booking.startDate, booking.endDate, booking._id),
        ).session(session)
        if (conflict) {
          throw storageError(409, 'Another rental for this property already overlaps those dates')
        }
      }

      booking.status = decision
      booking.ownerResponse = response
      if (decision === 'APPROVED') booking.approvedAt = new Date()
      else booking.rejectedAt = new Date()
      await booking.save({ session })
      updatedBooking = booking
    })
  } finally {
    await session.endSession()
  }
  return updatedBooking
}

export async function archiveStorageProperty({ propertyId, ownerId }) {
  const session = await mongoose.startSession()
  let property
  try {
    await session.withTransaction(async () => {
      property = await StorageProperty.findOneAndUpdate(
        { _id: propertyId, ownerId, status: 'ACTIVE' },
        { $inc: { availabilityVersion: 1 } },
        { session, returnDocument: 'after' },
      )
      if (!property) throw storageError(404, 'Your active storage property was not found')

      const currentOrFutureBooking = await StorageBooking.exists({
        propertyId: property._id,
        status: 'APPROVED',
        endDate: { $gt: new Date() },
      }).session(session)
      if (currentOrFutureBooking) {
        throw storageError(409, 'A property with an approved active or future rental cannot be archived')
      }

      property.status = 'INACTIVE'
      await property.save({ session })
      await StorageBooking.updateMany(
        { propertyId: property._id, status: 'PENDING' },
        { $set: { status: 'CANCELLED', ownerResponse: 'Property listing was archived by its owner.' } },
        { session },
      )
    })
  } finally {
    await session.endSession()
  }
  return property
}
