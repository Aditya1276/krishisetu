import mongoose from 'mongoose'
import BuyerRequirement from '../models/BuyerRequirement.js'
import CropListing from '../models/CropListing.js'
import CropOffer from '../models/CropOffer.js'
import { calculateGrossValuePaise, quantityFromKilograms, quantityToKilograms } from '../utils/units.js'

function marketplaceError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode })
}

function roundQuantity(quantityKg) {
  return Math.round(quantityKg * 100) / 100
}

function normalizeCropName(crop) {
  return crop.trim().toLocaleLowerCase('en')
}

function assertRequirementOpen(requirement, now = new Date()) {
  if (!requirement || requirement.status !== 'OPEN' || requirement.expiresAt <= now) {
    throw marketplaceError(409, 'This buyer requirement is no longer accepting offers')
  }
  if (requirement.remainingQuantityKg < requirement.minQuantityPerFarmerKg) {
    throw marketplaceError(409, 'This buyer requirement no longer has enough quantity available')
  }
}

function assertRequirementQuantity(requirement, quantityKg) {
  if (
    quantityKg < requirement.minQuantityPerFarmerKg ||
    quantityKg > requirement.maxQuantityPerFarmerKg ||
    quantityKg > requirement.remainingQuantityKg
  ) {
    throw marketplaceError(400, 'Quantity is outside the buyer requirement limits')
  }
}

function assertParticipant(offer, user) {
  const isFarmer = user.role === 'farmer' && offer.farmerId.equals(user.id)
  const isBuyer = user.role === 'buyer' && offer.buyerId.equals(user.id)
  if (!isFarmer && !isBuyer) throw marketplaceError(404, 'Offer not found')
}

async function loadAvailableListing(listingId, farmerId, quantityKg) {
  const listing = await CropListing.findOne({
    _id: listingId,
    farmerId,
    status: 'ACTIVE',
    expiresAt: { $gt: new Date() },
  })
  if (!listing) throw marketplaceError(404, 'Active crop listing not found')
  if (quantityKg > listing.quantityKg) {
    throw marketplaceError(409, 'Offer quantity exceeds the crop quantity currently available')
  }
  return listing
}

function assertListingMatchesRequirement(listing, requirement) {
  if (normalizeCropName(listing.crop) !== normalizeCropName(requirement.crop)) {
    throw marketplaceError(400, 'The selected crop listing does not match this requirement')
  }
  if (
    requirement.qualityGrade &&
    normalizeCropName(listing.qualityGrade || '') !== normalizeCropName(requirement.qualityGrade)
  ) {
    throw marketplaceError(400, 'The crop grade does not match this requirement')
  }
  if (
    requirement.maxMoisturePercent !== undefined &&
    (listing.moisturePercent === undefined || listing.moisturePercent > requirement.maxMoisturePercent)
  ) {
    throw marketplaceError(400, 'The crop moisture does not meet this requirement')
  }
}

function offerExpiry(listing, requirement) {
  const maximumExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  return new Date(
    Math.min(listing.expiresAt.getTime(), requirement?.expiresAt.getTime() ?? Infinity, maximumExpiry),
  )
}

export async function createCropOffer({
  cropListingId,
  requirementId = null,
  user,
  quantityKg,
  pricePerQuintalPaise,
  message,
}) {
  let requirement = null
  let farmerId
  let buyerId
  let proposedByRole

  if (user.role === 'buyer') {
    const listing = await CropListing.findOne({
      _id: cropListingId,
      status: 'ACTIVE',
      expiresAt: { $gt: new Date() },
    })
    if (!listing) throw marketplaceError(404, 'Active crop listing not found')
    if (listing.farmerId.equals(user.id))
      throw marketplaceError(400, 'You cannot make an offer on your own crop')
    if (quantityKg > listing.quantityKg) {
      throw marketplaceError(409, 'Offer quantity exceeds the crop quantity currently available')
    }
    farmerId = listing.farmerId
    buyerId = user.id
    proposedByRole = 'buyer'
    return CropOffer.create({
      cropListingId: listing._id,
      buyerId,
      farmerId,
      termsHistory: [{ proposedByRole, quantityKg, pricePerQuintalPaise, message }],
      lastProposedByRole: proposedByRole,
      expiresAt: offerExpiry(listing, requirement),
    })
  }

  if (user.role !== 'farmer' || !requirementId) {
    throw marketplaceError(403, 'Only a buyer can offer directly on a crop listing')
  }

  requirement = await BuyerRequirement.findById(requirementId)
  assertRequirementOpen(requirement)
  assertRequirementQuantity(requirement, quantityKg)
  const listing = await loadAvailableListing(cropListingId, user.id, quantityKg)
  assertListingMatchesRequirement(listing, requirement)

  farmerId = user.id
  buyerId = requirement.buyerId
  proposedByRole = 'farmer'
  return CropOffer.create({
    cropListingId: listing._id,
    requirementId: requirement._id,
    buyerId,
    farmerId,
    termsHistory: [{ proposedByRole, quantityKg, pricePerQuintalPaise, message }],
    lastProposedByRole: proposedByRole,
    expiresAt: offerExpiry(listing, requirement),
  })
}

export async function counterCropOffer({ offerId, user, quantityKg, pricePerQuintalPaise, message }) {
  const offer = await CropOffer.findById(offerId)
  if (!offer) throw marketplaceError(404, 'Offer not found')
  assertParticipant(offer, user)
  if (offer.status !== 'OPEN' || offer.expiresAt <= new Date()) {
    throw marketplaceError(409, 'This offer is no longer open')
  }
  if (offer.termsHistory.length >= 20) {
    throw marketplaceError(409, 'This offer has reached the negotiation limit')
  }

  const previousTerms = offer.termsHistory[offer.termsHistory.length - 1]
  if (previousTerms.proposedByRole === user.role) {
    throw marketplaceError(409, 'Wait for the other party to respond before countering')
  }

  const listing = await loadAvailableListing(offer.cropListingId, offer.farmerId, quantityKg)
  if (offer.requirementId) {
    const requirement = await BuyerRequirement.findById(offer.requirementId)
    assertRequirementOpen(requirement)
    assertRequirementQuantity(requirement, quantityKg)
    assertListingMatchesRequirement(listing, requirement)
  }

  const updatedOffer = await CropOffer.findOneAndUpdate(
    {
      _id: offer._id,
      status: 'OPEN',
      expiresAt: { $gt: new Date() },
      lastProposedByRole: { $ne: user.role },
      'termsHistory.19': { $exists: false },
    },
    {
      $push: {
        termsHistory: {
          proposedByRole: user.role,
          quantityKg,
          pricePerQuintalPaise,
          message,
          createdAt: new Date(),
        },
      },
      $set: { lastProposedByRole: user.role },
    },
    { returnDocument: 'after', runValidators: true },
  )
  if (!updatedOffer) throw marketplaceError(409, 'The offer changed before your counteroffer was saved')
  return updatedOffer
}

export async function rejectCropOffer({ offerId, user }) {
  const offer = await CropOffer.findById(offerId)
  if (!offer) throw marketplaceError(404, 'Offer not found')
  assertParticipant(offer, user)
  if (offer.status !== 'OPEN' || offer.expiresAt <= new Date()) {
    throw marketplaceError(409, 'This offer is no longer open')
  }
  if (offer.lastProposedByRole === user.role) {
    throw marketplaceError(409, 'Only the other party can accept or reject this offer')
  }

  const rejectedOffer = await CropOffer.findOneAndUpdate(
    {
      _id: offer._id,
      status: 'OPEN',
      expiresAt: { $gt: new Date() },
      lastProposedByRole: { $ne: user.role },
    },
    { $set: { status: 'REJECTED' } },
    { returnDocument: 'after' },
  )
  if (!rejectedOffer) throw marketplaceError(409, 'The offer changed before your response was saved')
  return rejectedOffer
}

export async function closeBuyerRequirement({ requirementId, buyerId }) {
  const session = await mongoose.startSession()
  let closedRequirement
  try {
    await session.withTransaction(async () => {
      closedRequirement = await BuyerRequirement.findOneAndUpdate(
        { _id: requirementId, buyerId, status: 'OPEN' },
        { $set: { status: 'CANCELLED' } },
        { session, returnDocument: 'after' },
      )
      if (!closedRequirement) {
        const existing = await BuyerRequirement.findOne({ _id: requirementId, buyerId }).session(session)
        if (!existing) throw marketplaceError(404, 'Buyer requirement not found')
        throw marketplaceError(409, 'This buyer requirement is already closed')
      }
      await CropOffer.updateMany(
        { requirementId: closedRequirement._id, status: 'OPEN' },
        { $set: { status: 'EXPIRED' } },
        { session },
      )
    })
  } finally {
    await session.endSession()
  }
  return closedRequirement
}

export async function acceptCropOffer({ offerId, user, acceptedQuantityKg }) {
  const session = await mongoose.startSession()
  let accepted = null
  try {
    await session.withTransaction(async () => {
      const offer = await CropOffer.findById(offerId).session(session)
      if (!offer) throw marketplaceError(404, 'Offer not found')
      assertParticipant(offer, user)
      if (offer.status !== 'OPEN' || offer.expiresAt <= new Date()) {
        throw marketplaceError(409, 'This offer is no longer open')
      }

      const currentTerms = offer.termsHistory.at(-1)
      if (offer.lastProposedByRole === user.role) {
        throw marketplaceError(409, 'Only the other party can accept this offer')
      }
      const quantityKg = roundQuantity(acceptedQuantityKg ?? currentTerms.quantityKg)
      if (quantityKg > currentTerms.quantityKg) {
        throw marketplaceError(400, 'Accepted quantity cannot exceed the latest offered quantity')
      }

      let requirement = null
      if (offer.requirementId) {
        requirement = await BuyerRequirement.findById(offer.requirementId).session(session)
        assertRequirementOpen(requirement)
        assertRequirementQuantity(requirement, quantityKg)
      }

      const listing = await CropListing.findOneAndUpdate(
        {
          _id: offer.cropListingId,
          farmerId: offer.farmerId,
          status: 'ACTIVE',
          expiresAt: { $gt: new Date() },
          quantityKg: { $gte: quantityKg },
        },
        { $inc: { quantityKg: -quantityKg } },
        { session, returnDocument: 'after', runValidators: true },
      )
      if (!listing) {
        throw marketplaceError(409, 'Not enough crop quantity remains; counter with a smaller quantity')
      }

      listing.quantityKg = roundQuantity(listing.quantityKg)
      listing.quantity = quantityFromKilograms(listing.quantityKg, listing.unit)
      if (requirement) assertListingMatchesRequirement(listing, requirement)
      if (listing.quantityKg === 0) listing.status = 'SOLD'
      await listing.save({ session })

      if (requirement) {
        const updatedRequirement = await BuyerRequirement.findOneAndUpdate(
          {
            _id: requirement._id,
            status: 'OPEN',
            expiresAt: { $gt: new Date() },
            remainingQuantityKg: { $gte: quantityKg },
          },
          { $inc: { remainingQuantityKg: -quantityKg, fulfilledQuantityKg: quantityKg } },
          { session, returnDocument: 'after', runValidators: true },
        )
        if (!updatedRequirement) {
          throw marketplaceError(409, 'The buyer requirement no longer has enough quantity available')
        }
        updatedRequirement.remainingQuantityKg = roundQuantity(updatedRequirement.remainingQuantityKg)
        updatedRequirement.fulfilledQuantityKg = roundQuantity(updatedRequirement.fulfilledQuantityKg)
        if (updatedRequirement.remainingQuantityKg < updatedRequirement.minQuantityPerFarmerKg) {
          updatedRequirement.status = 'CLOSED'
          await CropOffer.updateMany(
            { requirementId: requirement._id, status: 'OPEN', _id: { $ne: offer._id } },
            { $set: { status: 'EXPIRED' } },
            { session },
          )
        }
        await updatedRequirement.save({ session })
      }

      offer.status = 'ACCEPTED'
      offer.acceptedQuantityKg = quantityKg
      offer.acceptedPricePerQuintalPaise = currentTerms.pricePerQuintalPaise
      offer.acceptedAt = new Date()
      await offer.save({ session })
      accepted = {
        offer,
        listing,
        grossValuePaise: calculateGrossValuePaise(quantityKg, currentTerms.pricePerQuintalPaise),
      }
    })
  } finally {
    await session.endSession()
  }
  return accepted
}

export async function submitFarmerRequirementOffer({
  requirementId,
  user,
  cropListingId,
  quantity,
  unit,
  pricePerQuintalRupees,
  message,
}) {
  return createCropOffer({
    cropListingId,
    requirementId,
    user,
    quantityKg: quantityToKilograms(quantity, unit),
    pricePerQuintalPaise: Math.round(pricePerQuintalRupees * 100),
    message,
  })
}
