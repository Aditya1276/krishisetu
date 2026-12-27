import mongoose from 'mongoose'

const buyerRequirementSchema = new mongoose.Schema(
  {
    buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    crop: { type: String, required: true, trim: true, maxlength: 80, index: true },
    totalQuantityKg: { type: Number, required: true, min: 0.01 },
    remainingQuantityKg: { type: Number, required: true, min: 0 },
    fulfilledQuantityKg: { type: Number, default: 0, min: 0 },
    minQuantityPerFarmerKg: { type: Number, required: true, min: 0.01 },
    maxQuantityPerFarmerKg: { type: Number, required: true, min: 0.01 },
    pricePerQuintalPaise: { type: Number, required: true, min: 1 },
    qualityGrade: { type: String, trim: true, maxlength: 50 },
    maxMoisturePercent: { type: Number, min: 0, max: 100 },
    pickupDelivery: { type: String, enum: ['pickup', 'delivery', 'either'], required: true },
    paymentTerms: { type: String, trim: true, maxlength: 300 },
    location: {
      district: { type: String, required: true, trim: true, maxlength: 100, index: true },
      state: { type: String, required: true, trim: true, maxlength: 100, default: 'Maharashtra' },
    },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: ['OPEN', 'CLOSED', 'CANCELLED'], default: 'OPEN', index: true },
  },
  { timestamps: true },
)

buyerRequirementSchema.index({ status: 1, crop: 1, 'location.district': 1, expiresAt: 1 })

export default mongoose.model('BuyerRequirement', buyerRequirementSchema)
