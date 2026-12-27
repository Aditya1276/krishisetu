import { Router } from 'express'
import BuyerRequirement from '../models/BuyerRequirement.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { closeBuyerRequirement, submitFarmerRequirementOffer } from '../services/marketplace.js'
import { sendError, sendSuccess } from '../utils/response.js'
import { priceToPaisePerQuintal, quantityToKilograms } from '../utils/units.js'
import {
  requirementInputSchema,
  requirementQuerySchema,
  offerInputSchema,
} from '../validators/marketplace.js'

const router = Router()

function validId(value) {
  return /^[a-f\d]{24}$/i.test(value)
}

router.get('/', requireDatabase, async (request, response, next) => {
  try {
    const parsed = requirementQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return sendError(
        response,
        400,
        'Invalid requirement search filters',
        parsed.error.issues.map((issue) => issue.message),
      )
    }
    const { crop, district, page, limit } = parsed.data
    const filter = {
      status: 'OPEN',
      expiresAt: { $gt: new Date() },
      $expr: { $gte: ['$remainingQuantityKg', '$minQuantityPerFarmerKg'] },
    }
    if (crop) filter.crop = { $regex: crop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
    if (district)
      filter['location.district'] = { $regex: district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }

    const [requirements, total] = await Promise.all([
      BuyerRequirement.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('buyerId', 'name district'),
      BuyerRequirement.countDocuments(filter),
    ])
    return sendSuccess(
      response,
      200,
      'Buyer requirements loaded',
      { requirements },
      { page, limit, total, pages: Math.ceil(total / limit) },
    )
  } catch (error) {
    return next(error)
  }
})

router.get('/mine', requireAuth, requireRole('buyer'), requireDatabase, async (request, response, next) => {
  try {
    const requirements = await BuyerRequirement.find({ buyerId: request.user.id }).sort({ createdAt: -1 })
    return sendSuccess(response, 200, 'Your buyer requirements loaded', { requirements })
  } catch (error) {
    return next(error)
  }
})

router.post('/', requireAuth, requireRole('buyer'), requireDatabase, async (request, response, next) => {
  try {
    const parsed = requirementInputSchema.safeParse(request.body)
    if (!parsed.success) {
      return sendError(
        response,
        400,
        'Please correct the buyer requirement details',
        parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
      )
    }

    const input = parsed.data
    const totalQuantityKg = quantityToKilograms(input.quantity, input.unit)
    const minQuantityPerFarmerKg = quantityToKilograms(input.minQuantityPerFarmer, input.unit)
    const maxQuantityPerFarmerKg = quantityToKilograms(input.maxQuantityPerFarmer, input.unit)
    if (minQuantityPerFarmerKg > maxQuantityPerFarmerKg || maxQuantityPerFarmerKg > totalQuantityKg) {
      return sendError(response, 400, 'Per-farmer quantity limits must fit within the total requirement')
    }

    const requirement = await BuyerRequirement.create({
      buyerId: request.user.id,
      crop: input.crop,
      totalQuantityKg,
      remainingQuantityKg: totalQuantityKg,
      minQuantityPerFarmerKg,
      maxQuantityPerFarmerKg,
      pricePerQuintalPaise: priceToPaisePerQuintal(input.pricePerQuintalRupees, 'quintal'),
      qualityGrade: input.qualityGrade,
      maxMoisturePercent: input.maxMoisturePercent,
      pickupDelivery: input.pickupDelivery,
      paymentTerms: input.paymentTerms,
      location: input.location,
      expiresAt: input.expiresAt,
    })
    return sendSuccess(response, 201, 'Buyer requirement published', { requirement })
  } catch (error) {
    return next(error)
  }
})

router.post(
  '/:id/offers',
  requireAuth,
  requireRole('farmer'),
  requireDatabase,
  async (request, response, next) => {
    if (!validId(request.params.id)) return sendError(response, 404, 'Buyer requirement not found')
    try {
      const parsed = offerInputSchema.safeParse(request.body)
      if (!parsed.success) {
        return sendError(
          response,
          400,
          'Please correct the crop offer details',
          parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
        )
      }
      const input = parsed.data
      const offer = await submitFarmerRequirementOffer({
        requirementId: request.params.id,
        user: request.user,
        ...input,
        quantity: input.quantityKg,
        unit: 'kg',
        pricePerQuintalRupees: input.pricePerQuintalRupees,
      })
      return sendSuccess(response, 201, 'Offer sent to buyer', { offer })
    } catch (error) {
      return next(error)
    }
  },
)

router.post(
  '/:id/close',
  requireAuth,
  requireRole('buyer'),
  requireDatabase,
  async (request, response, next) => {
    if (!validId(request.params.id)) return sendError(response, 404, 'Buyer requirement not found')
    try {
      const requirement = await closeBuyerRequirement({
        requirementId: request.params.id,
        buyerId: request.user.id,
      })
      return sendSuccess(response, 200, 'Buyer requirement closed', { requirement })
    } catch (error) {
      return next(error)
    }
  },
)

export default router
