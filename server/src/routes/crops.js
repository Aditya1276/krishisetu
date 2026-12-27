import { Router } from 'express'
import CropListing from '../models/CropListing.js'
import CropOffer from '../models/CropOffer.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { cropInputSchema, cropQuerySchema } from '../validators/crop.js'
import { sendError, sendSuccess } from '../utils/response.js'
import { normalizeQuantityAndPrice } from '../utils/units.js'
import {
  isOwnedCropImagePath,
  persistCropImages,
  receiveCropImages,
  removeCropImageFiles,
} from '../middleware/cropImages.js'

const router = Router()

function normalizeCrop(input) {
  const normalized = normalizeQuantityAndPrice(input.quantity, input.unit, input.pricePerUnitRupees)
  return {
    ...input,
    ...normalized,
    location: input.location
      ? {
          ...input.location,
          pincode: input.location.pincode || undefined,
          coordinates: input.location.coordinates
            ? { type: 'Point', coordinates: input.location.coordinates }
            : undefined,
        }
      : undefined,
  }
}

function publicListing(listing) {
  const result = listing.toObject()
  delete result.location?.coordinates
  return result
}

function validateInput(request, response, next) {
  const parsed = cropInputSchema.safeParse(request.body)
  if (!parsed.success) {
    return sendError(
      response,
      400,
      'Please correct the crop listing details',
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    )
  }
  request.validatedBody = parsed.data
  return next()
}

async function loadOwnedListing(request, response, next) {
  try {
    const listing = await CropListing.findOne({
      _id: request.params.id,
      farmerId: request.user.id,
    })
    if (!listing) return sendError(response, 404, 'Your crop listing was not found')
    request.cropListing = listing
    return next()
  } catch (error) {
    if (error.name === 'CastError') return sendError(response, 404, 'Crop listing not found')
    return next(error)
  }
}

router.get('/', requireDatabase, async (request, response, next) => {
  try {
    const parsed = cropQuerySchema.safeParse(request.query)
    if (!parsed.success)
      return sendError(
        response,
        400,
        'Invalid search filters',
        parsed.error.issues.map((issue) => issue.message),
      )
    const { crop, district, minPricePerQuintal, maxPricePerQuintal, minQuantityKg, page, limit, sort } =
      parsed.data
    const filter = { status: 'ACTIVE', expiresAt: { $gt: new Date() } }
    if (crop) filter.crop = { $regex: crop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
    if (district) filter['location.district'] = district
    if (minPricePerQuintal !== undefined || maxPricePerQuintal !== undefined) {
      filter.pricePerQuintalPaise = {}
      if (minPricePerQuintal !== undefined) {
        filter.pricePerQuintalPaise.$gte = Math.round(minPricePerQuintal * 100)
      }
      if (maxPricePerQuintal !== undefined) {
        filter.pricePerQuintalPaise.$lte = Math.round(maxPricePerQuintal * 100)
      }
    }
    if (minQuantityKg !== undefined) filter.quantityKg = { $gte: minQuantityKg }
    const sortBy =
      sort === 'price_asc'
        ? { pricePerQuintalPaise: 1 }
        : sort === 'price_desc'
          ? { pricePerQuintalPaise: -1 }
          : { createdAt: -1 }
    const [listings, total] = await Promise.all([
      CropListing.find(filter)
        .sort(sortBy)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('farmerId', 'name district'),
      CropListing.countDocuments(filter),
    ])
    return sendSuccess(
      response,
      200,
      'Crop listings loaded',
      { listings: listings.map(publicListing) },
      {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    )
  } catch (error) {
    return next(error)
  }
})

router.get(
  '/my-listings',
  requireAuth,
  requireRole('farmer'),
  requireDatabase,
  async (request, response, next) => {
    try {
      const listings = await CropListing.find({ farmerId: request.user.id }).sort({ createdAt: -1 })
      return sendSuccess(response, 200, 'Your listings loaded', { listings })
    } catch (error) {
      return next(error)
    }
  },
)

router.get(
  '/my-listings/:id',
  requireAuth,
  requireRole('farmer'),
  requireDatabase,
  async (request, response, next) => {
    try {
      const listing = await CropListing.findOne({ _id: request.params.id, farmerId: request.user.id })
      if (!listing) return sendError(response, 404, 'Your crop listing was not found')
      return sendSuccess(response, 200, 'Your crop listing loaded', { listing })
    } catch (error) {
      if (error.name === 'CastError') return sendError(response, 404, 'Crop listing not found')
      return next(error)
    }
  },
)

router.post(
  '/',
  requireAuth,
  requireRole('farmer'),
  requireDatabase,
  validateInput,
  async (request, response, next) => {
    try {
      const listing = await CropListing.create({
        ...normalizeCrop(request.validatedBody),
        farmerId: request.user.id,
      })
      return sendSuccess(response, 201, 'Crop listing created', { listing })
    } catch (error) {
      return next(error)
    }
  },
)

router.get('/:id', requireDatabase, async (request, response, next) => {
  try {
    const listing = await CropListing.findOne({
      _id: request.params.id,
      status: 'ACTIVE',
      expiresAt: { $gt: new Date() },
    }).populate('farmerId', 'name district')
    if (!listing) return sendError(response, 404, 'Crop listing not found')
    return sendSuccess(response, 200, 'Crop listing loaded', { listing: publicListing(listing) })
  } catch (error) {
    if (error.name === 'CastError') return sendError(response, 404, 'Crop listing not found')
    return next(error)
  }
})

router.patch(
  '/:id',
  requireAuth,
  requireRole('farmer'),
  requireDatabase,
  validateInput,
  async (request, response, next) => {
    try {
      const listing = await CropListing.findOne({ _id: request.params.id, farmerId: request.user.id })
      if (!listing) return sendError(response, 404, 'Your crop listing was not found')
      if (['SOLD', 'EXPIRED', 'CANCELLED'].includes(listing.status)) {
        return sendError(response, 409, 'This listing can no longer be edited')
      }
      const hasOpenOffers = await CropOffer.exists({
        cropListingId: listing._id,
        status: 'OPEN',
        expiresAt: { $gt: new Date() },
      })
      const input = request.validatedBody
      if (
        hasOpenOffers &&
        (input.crop.toLocaleLowerCase('en') !== listing.crop.toLocaleLowerCase('en') ||
          input.qualityGrade !== listing.qualityGrade ||
          input.moisturePercent !== listing.moisturePercent)
      ) {
        return sendError(
          response,
          409,
          'Crop, grade, and moisture cannot change while there are open offers on this listing',
        )
      }
      Object.assign(listing, normalizeCrop(input))
      await listing.save()
      return sendSuccess(response, 200, 'Crop listing updated', { listing })
    } catch (error) {
      if (error.name === 'CastError') return sendError(response, 404, 'Crop listing not found')
      return next(error)
    }
  },
)

router.delete(
  '/:id',
  requireAuth,
  requireRole('farmer'),
  requireDatabase,
  async (request, response, next) => {
    try {
      const listing = await CropListing.findOne({ _id: request.params.id, farmerId: request.user.id })
      if (!listing) return sendError(response, 404, 'Your crop listing was not found')
      if (listing.status === 'SOLD')
        return sendError(response, 409, 'Sold listings are retained for transaction history')
      listing.status = 'CANCELLED'
      await listing.save()
      return sendSuccess(response, 200, 'Crop listing archived')
    } catch (error) {
      if (error.name === 'CastError') return sendError(response, 404, 'Crop listing not found')
      return next(error)
    }
  },
)

router.post(
  '/:id/images',
  requireAuth,
  requireRole('farmer'),
  requireDatabase,
  loadOwnedListing,
  receiveCropImages,
  persistCropImages,
  async (request, response, next) => {
    const listing = request.cropListing
    if (listing.images.length + request.savedCropImageUrls.length > 5) {
      try {
        await removeCropImageFiles(request.savedCropImageUrls)
      } catch (error) {
        return next(error)
      }
      return sendError(response, 400, 'A crop listing can have at most 5 images')
    }

    try {
      listing.images.push(...request.savedCropImageUrls)
      await listing.save()
      return sendSuccess(response, 201, 'Crop images uploaded', { listing })
    } catch (error) {
      try {
        await removeCropImageFiles(request.savedCropImageUrls)
      } catch (cleanupError) {
        return next(cleanupError)
      }
      return next(error)
    }
  },
)

router.delete(
  '/:id/images/:filename',
  requireAuth,
  requireRole('farmer'),
  requireDatabase,
  loadOwnedListing,
  async (request, response, next) => {
    const { filename } = request.params
    const imageUrl = `/uploads/${filename}`
    if (!isOwnedCropImagePath(filename) || !request.cropListing.images.includes(imageUrl)) {
      return sendError(response, 404, 'Crop image not found')
    }

    try {
      request.cropListing.images.pull(imageUrl)
      await request.cropListing.save()
      await removeCropImageFiles([imageUrl])
      return sendSuccess(response, 200, 'Crop image removed', { listing: request.cropListing })
    } catch (error) {
      return next(error)
    }
  },
)

export default router
