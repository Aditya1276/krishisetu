import mongoose from 'mongoose'

const offerTermSchema = new mongoose.Schema(
  {
    proposedByRole: { type: String, enum: ['buyer', 'farmer'], required: true },
    quantityKg: { type: Number, required: true, min: 0.01 },
    pricePerQuintalPaise: { type: Number, required: true, min: 1 },
    message: { type: String, trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const cropOfferSchema = new mongoose.Schema(
  {
    cropListingId: { type: mongoose.Schema.Types.ObjectId, ref: 'CropListing', required: true, index: true },
    requirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BuyerRequirement',
      default: null,
      index: true,
    },
    buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    termsHistory: {
      type: [offerTermSchema],
      validate: {
        validator(value) {
          return value.length > 0 && value.length <= 20
        },
        message: 'An offer must have between 1 and 20 negotiation turns',
      },
    },
    lastProposedByRole: { type: String, enum: ['buyer', 'farmer'], required: true },
    status: {
      type: String,
      enum: ['OPEN', 'ACCEPTED', 'REJECTED', 'EXPIRED'],
      default: 'OPEN',
      index: true,
    },
    expiresAt: { type: Date, required: true },
    acceptedQuantityKg: { type: Number, min: 0.01 },
    acceptedPricePerQuintalPaise: { type: Number, min: 1 },
    acceptedAt: { type: Date },
  },
  { timestamps: true },
)

cropOfferSchema.index({ farmerId: 1, status: 1, createdAt: -1 })
cropOfferSchema.index({ buyerId: 1, status: 1, createdAt: -1 })

export default mongoose.model('CropOffer', cropOfferSchema)
