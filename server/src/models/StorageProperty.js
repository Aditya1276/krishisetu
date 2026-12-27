import mongoose from 'mongoose'

const storagePropertySchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    propertyType: {
      type: String,
      enum: ['shop', 'godown', 'warehouse', 'storage_room'],
      required: true,
      index: true,
    },
    description: { type: String, trim: true, maxlength: 2000 },
    areaSqFt: { type: Number, min: 0.01 },
    capacityKg: { type: Number, required: true, min: 0.01, index: true },
    monthlyRentPaise: { type: Number, required: true, min: 1, index: true },
    images: {
      type: [{ type: String, match: /^\/uploads\/[\da-f-]{36}\.(jpg|png|webp)$/ }],
      default: [],
      validate: {
        validator(value) {
          return value.length <= 5
        },
        message: 'A storage property can have at most five images',
      },
    },
    location: {
      village: { type: String, trim: true, maxlength: 100 },
      taluka: { type: String, trim: true, maxlength: 100 },
      district: { type: String, required: true, trim: true, maxlength: 100, index: true },
      state: { type: String, required: true, trim: true, maxlength: 100, default: 'Maharashtra' },
      pincode: { type: String, trim: true, match: /^\d{6}$/ },
      address: { type: String, trim: true, maxlength: 300 },
    },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', index: true },
    availabilityVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
)

storagePropertySchema.index({ status: 1, propertyType: 1, 'location.district': 1, monthlyRentPaise: 1 })

export default mongoose.model('StorageProperty', storagePropertySchema)
