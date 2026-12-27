import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import {
  isOwnedCropImagePath,
  maxCropImages,
  persistCropImages,
  receiveCropImages,
  removeCropImageFiles,
} from '../middleware/cropImages.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import StorageBooking from '../models/StorageBooking.js'
import StorageProperty from '../models/StorageProperty.js'
import {
  archiveStorageProperty,
  createStorageBooking,
  decideStorageBooking,
  searchStorageProperties,
} from '../services/storage.js'
import { sendError, sendSuccess } from '../utils/response.js'
import {
  storageBookingDecisionSchema,
  storageBookingInputSchema,
  storagePropertyInputSchema,
  storagePropertyQuerySchema,
} from '../validators/storage.js'

const router = Router()

function validId(value) {
  return /^[a-f\d]{24}$/i.test(value)
}

function validateBody(schema, request, response) {
  const parsed = schema.safeParse(request.body)
  if (!parsed.success) {
    sendError(
      response,
      400,
      'Please correct the storage details',
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    )
    return null
  }
  return parsed.data
}

function normalizeProperty(input) {
  return {
    ...input,
    monthlyRentPaise: Math.round(input.monthlyRentRupees * 100),
    location: {
      ...input.location,
      pincode: input.location.pincode || undefined,
    },
  }
}

function publicProperty(property) {
  const result = property.toObject()
  if (result.location) {
    delete result.location.address
    delete result.location.pincode
  }
  result.monthlyRentRupees = result.monthlyRentPaise / 100
  return result
}

async function findOwnedProperty(request, response, next) {
  try {
    const property = await StorageProperty.findOne({
      _id: request.params.id,
      ownerId: request.user.id,
      status: 'ACTIVE',
    })
    if (!property) return sendError(response, 404, 'Your active storage property was not found')
    request.storageProperty = property
    return next()
  } catch (error) {
    if (error.name === 'CastError') return sendError(response, 404, 'Storage property not found')
    return next(error)
  }
}

router.get('/properties', requireDatabase, async (request, response, next) => {
  try {
    const parsed = storagePropertyQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return sendError(
        response,
        400,
        'Invalid storage search filters',
        parsed.error.issues.map((issue) => issue.message),
      )
    }
    const result = await searchStorageProperties(parsed.data)
    return sendSuccess(
      response,
      200,
      'Storage properties loaded',
      { properties: result.properties.map(publicProperty) },
      {
        page: result.page,
        limit: result.limit,
        total: result.total,
        pages: Math.ceil(result.total / result.limit),
      },
    )
  } catch (error) {
    return next(error)
  }
})

router.get(
  '/properties/mine',
  requireAuth,
  requireRole('storage_owner'),
  requireDatabase,
  async (request, response, next) => {
    try {
      const properties = await StorageProperty.find({ ownerId: request.user.id }).sort({ createdAt: -1 })
      return sendSuccess(response, 200, 'Your storage properties loaded', { properties })
    } catch (error) {
      return next(error)
    }
  },
)

router.post(
  '/properties',
  requireAuth,
  requireRole('storage_owner'),
  requireDatabase,
  async (request, response, next) => {
    const input = validateBody(storagePropertyInputSchema, request, response)
    if (!input) return
    try {
      const property = await StorageProperty.create({
        ...normalizeProperty(input),
        ownerId: request.user.id,
      })
      return sendSuccess(response, 201, 'Storage property listed', { property })
    } catch (error) {
      return next(error)
    }
  },
)

router.get('/properties/:id', requireDatabase, async (request, response, next) => {
  if (!validId(request.params.id)) return sendError(response, 404, 'Storage property not found')
  try {
    const property = await StorageProperty.findOne({ _id: request.params.id, status: 'ACTIVE' }).populate(
      'ownerId',
      'name',
    )
    if (!property) return sendError(response, 404, 'Storage property not found')
    return sendSuccess(response, 200, 'Storage property loaded', { property: publicProperty(property) })
  } catch (error) {
    return next(error)
  }
})

router.patch(
  '/properties/:id',
  requireAuth,
  requireRole('storage_owner'),
  requireDatabase,
  findOwnedProperty,
  async (request, response, next) => {
    const input = validateBody(storagePropertyInputSchema, request, response)
    if (!input) return
    try {
      Object.assign(request.storageProperty, normalizeProperty(input))
      await request.storageProperty.save()
      return sendSuccess(response, 200, 'Storage property updated', { property: request.storageProperty })
    } catch (error) {
      return next(error)
    }
  },
)

router.delete(
  '/properties/:id',
  requireAuth,
  requireRole('storage_owner'),
  requireDatabase,
  async (request, response, next) => {
    if (!validId(request.params.id)) return sendError(response, 404, 'Storage property not found')
    try {
      const property = await archiveStorageProperty({
        propertyId: request.params.id,
        ownerId: request.user.id,
      })
      return sendSuccess(response, 200, 'Storage property archived', { property })
    } catch (error) {
      return next(error)
    }
  },
)

router.post(
  '/properties/:id/images',
  requireAuth,
  requireRole('storage_owner'),
  requireDatabase,
  findOwnedProperty,
  receiveCropImages,
  async (request, response, next) => {
    if (request.storageProperty.images.length + (request.files || []).length > maxCropImages) {
      return sendError(response, 400, `A storage property can have at most ${maxCropImages} images`)
    }
    return persistCropImages(request, response, async (error) => {
      if (error) return next(error)
      try {
        request.storageProperty.images.push(...request.savedCropImageUrls)
        await request.storageProperty.save()
        return sendSuccess(response, 201, 'Storage property images uploaded', {
          property: request.storageProperty,
        })
      } catch (saveError) {
        await removeCropImageFiles(request.savedCropImageUrls)
        return next(saveError)
      }
    })
  },
)

router.delete(
  '/properties/:id/images/:filename',
  requireAuth,
  requireRole('storage_owner'),
  requireDatabase,
  findOwnedProperty,
  async (request, response, next) => {
    try {
      const filename = request.params.filename
      if (!isOwnedCropImagePath(filename)) return sendError(response, 404, 'Storage property image not found')
      const imagePath = `/uploads/${filename}`
      if (!request.storageProperty.images.includes(imagePath)) {
        return sendError(response, 404, 'Storage property image not found')
      }
      request.storageProperty.images = request.storageProperty.images.filter((image) => image !== imagePath)
      await request.storageProperty.save()
      await removeCropImageFiles([imagePath])
      return sendSuccess(response, 200, 'Storage property image removed', {
        property: request.storageProperty,
      })
    } catch (error) {
      return next(error)
    }
  },
)

router.get(
  '/bookings',
  requireAuth,
  requireRole('farmer', 'storage_owner'),
  requireDatabase,
  async (request, response, next) => {
    try {
      const filter =
        request.user.role === 'farmer' ? { farmerId: request.user.id } : { ownerId: request.user.id }
      const bookings = await StorageBooking.find(filter)
        .sort({ createdAt: -1 })
        .limit(100)
        .populate('propertyId', 'name propertyType capacityKg monthlyRentPaise location images status')
        .populate('farmerId', 'name district')
        .populate('ownerId', 'name')
      const visibleBookings = bookings.map((booking) => {
        const result = booking.toObject()
        if (result.status !== 'APPROVED' && result.propertyId?.location) {
          delete result.propertyId.location.address
          delete result.propertyId.location.pincode
        }
        return result
      })
      return sendSuccess(response, 200, 'Storage booking requests loaded', { bookings: visibleBookings })
    } catch (error) {
      return next(error)
    }
  },
)

router.post(
  '/properties/:id/bookings',
  requireAuth,
  requireRole('farmer'),
  requireDatabase,
  async (request, response, next) => {
    if (!validId(request.params.id)) return sendError(response, 404, 'Storage property not found')
    const input = validateBody(storageBookingInputSchema, request, response)
    if (!input) return
    try {
      const booking = await createStorageBooking({
        propertyId: request.params.id,
        farmerId: request.user.id,
        input,
      })
      return sendSuccess(response, 201, 'Storage rental request sent', { booking })
    } catch (error) {
      return next(error)
    }
  },
)

for (const decision of ['APPROVED', 'REJECTED']) {
  const action = decision === 'APPROVED' ? 'approve' : 'reject'
  router.post(
    `/bookings/:id/${action}`,
    requireAuth,
    requireRole('storage_owner'),
    requireDatabase,
    async (request, response, next) => {
      if (!validId(request.params.id)) return sendError(response, 404, 'Storage booking request not found')
      const input = validateBody(storageBookingDecisionSchema, request, response)
      if (!input) return
      try {
        const booking = await decideStorageBooking({
          bookingId: request.params.id,
          ownerId: request.user.id,
          decision,
          response: input.response,
        })
        return sendSuccess(response, 200, `Storage request ${decision.toLowerCase()}`, { booking })
      } catch (error) {
        return next(error)
      }
    },
  )
}

export default router
