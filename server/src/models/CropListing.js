import mongoose from 'mongoose'

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: {
      type: [Number],
      validate: {
        validator(value) {
          return value.length === 2 && value.every(Number.isFinite)
        },
        message: 'Coordinates must be [longitude, latitude]',
      },
    },
  },
  { _id: false },
)

const cropListingSchema = new mongoose.Schema(
  {
    farmerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    crop: { type: String, required: true, trim: true, maxlength: 80, index: true },
    variety: { type: String, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 2000 },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: ['kg', 'quintal', 'tonne'], required: true },
    quantityKg: { type: Number, required: true, min: 0 },
    pricePerUnitRupees: { type: Number, required: true, min: 0.01 },
    pricePerQuintalPaise: { type: Number, required: true, min: 1 },
    images: {
      type: [{ type: String, match: /^\/uploads\/[\da-f-]{36}\.(jpg|png|webp)$/ }],
      default: [],
    },
    harvestDate: { type: Date },
    qualityGrade: { type: String, trim: true, maxlength: 50 },
    moisturePercent: { type: Number, min: 0, max: 100 },
    location: {
      village: { type: String, trim: true, maxlength: 100 },
      taluka: { type: String, trim: true, maxlength: 100 },
      district: { type: String, trim: true, maxlength: 100, index: true },
      state: { type: String, trim: true, maxlength: 100, default: 'Maharashtra' },
      pincode: { type: String, trim: true, match: /^\d{6}$/ },
      coordinates: pointSchema,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'RESERVED', 'PARTIALLY_SOLD', 'SOLD', 'EXPIRED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
  },
  { timestamps: true },
)

cropListingSchema.index({ 'location.coordinates': '2dsphere' })
cropListingSchema.index({ status: 1, crop: 1, 'location.district': 1, createdAt: -1 })

export default mongoose.model('CropListing', cropListingSchema)
