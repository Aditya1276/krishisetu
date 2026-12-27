import { Router } from 'express'
import CropListing from '../models/CropListing.js'
import CropOffer from '../models/CropOffer.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import {
  acceptCropOffer,
  counterCropOffer,
  createCropOffer,
  rejectCropOffer,
} from '../services/marketplace.js'
import { sendError, sendSuccess } from '../utils/response.js'
import { priceToPaisePerQuintal } from '../utils/units.js'
import {
  acceptOfferInputSchema,
  counterOfferInputSchema,
  offerInputSchema,
} from '../validators/marketplace.js'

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
      'Please correct the offer details',
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    )
    return null
  }
  return parsed.data
}

router.get(
  '/',
  requireAuth,
  requireRole('buyer', 'farmer'),
  requireDatabase,
  async (request, response, next) => {
    try {
      const now = new Date()
      const ownershipFilter =
        request.user.role === 'buyer' ? { buyerId: request.user.id } : { farmerId: request.user.id }
      const openOffers = await CropOffer.find({ ...ownershipFilter, status: 'OPEN' }).select(
        '_id cropListingId expiresAt',
      )
      const activeListingIds = await CropListing.find({
        _id: { $in: openOffers.map((offer) => offer.cropListingId) },
        status: 'ACTIVE',
        expiresAt: { $gt: now },
      }).distinct('_id')
      const activeListingIdSet = new Set(activeListingIds.map(String))
      const expiredOfferIds = openOffers
        .filter((offer) => offer.expiresAt <= now || !activeListingIdSet.has(offer.cropListingId.toString()))
        .map((offer) => offer._id)
      if (expiredOfferIds.length) {
        await CropOffer.updateMany(
          { _id: { $in: expiredOfferIds }, status: 'OPEN' },
          { $set: { status: 'EXPIRED' } },
        )
      }
      const offers = await CropOffer.find(ownershipFilter)
        .sort({ updatedAt: -1 })
        .limit(100)
        .populate(
          'cropListingId',
          'crop variety quantity quantityKg unit pricePerUnitRupees qualityGrade moisturePercent location.district location.state',
        )
        .populate('buyerId', 'name district')
        .populate('farmerId', 'name district')
        .populate('requirementId', 'crop remainingQuantityKg location.district')
      return sendSuccess(response, 200, 'Offers loaded', { offers })
    } catch (error) {
      return next(error)
    }
  },
)

router.post('/', requireAuth, requireRole('buyer'), requireDatabase, async (request, response, next) => {
  const input = validateBody(offerInputSchema, request, response)
  if (!input) return
  try {
    const offer = await createCropOffer({
      ...input,
      user: request.user,
      pricePerQuintalPaise: priceToPaisePerQuintal(input.pricePerQuintalRupees, 'quintal'),
    })
    return sendSuccess(response, 201, 'Crop purchase offer sent', { offer })
  } catch (error) {
    return next(error)
  }
})

router.post(
  '/:id/counter',
  requireAuth,
  requireRole('buyer', 'farmer'),
  requireDatabase,
  async (request, response, next) => {
    if (!validId(request.params.id)) return sendError(response, 404, 'Offer not found')
    const input = validateBody(counterOfferInputSchema, request, response)
    if (!input) return
    try {
      const offer = await counterCropOffer({
        offerId: request.params.id,
        user: request.user,
        ...input,
        pricePerQuintalPaise: priceToPaisePerQuintal(input.pricePerQuintalRupees, 'quintal'),
      })
      return sendSuccess(response, 200, 'Counteroffer sent', { offer })
    } catch (error) {
      return next(error)
    }
  },
)

router.post(
  '/:id/accept',
  requireAuth,
  requireRole('buyer', 'farmer'),
  requireDatabase,
  async (request, response, next) => {
    if (!validId(request.params.id)) return sendError(response, 404, 'Offer not found')
    const input = validateBody(acceptOfferInputSchema, request, response)
    if (!input) return
    try {
      const result = await acceptCropOffer({
        offerId: request.params.id,
        user: request.user,
        ...input,
      })
      return sendSuccess(response, 200, 'Offer accepted and crop quantity updated', {
        offer: result.offer,
        listing: result.listing,
        grossValuePaise: result.grossValuePaise,
      })
    } catch (error) {
      return next(error)
    }
  },
)

router.post(
  '/:id/reject',
  requireAuth,
  requireRole('buyer', 'farmer'),
  requireDatabase,
  async (request, response, next) => {
    if (!validId(request.params.id)) return sendError(response, 404, 'Offer not found')
    try {
      const offer = await rejectCropOffer({ offerId: request.params.id, user: request.user })
      return sendSuccess(response, 200, 'Offer rejected', { offer })
    } catch (error) {
      return next(error)
    }
  },
)

export default router
