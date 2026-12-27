import mongoose from 'mongoose'

const storageBookingSchema = new mongoose.Schema(
  {
    propertyId: { type: mongoose.Schema.Types.ObjectId, ref: 'StorageProperty', required: true, index: true },
    farmerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    months: { type: Number, required: true, min: 1, max: 36 },
    requiredCapacityKg: { type: Number, required: true, min: 0.01 },
    monthlyRentPaise: { type: Number, required: true, min: 1 },
    message: { type: String, trim: true, maxlength: 500 },
    ownerResponse: { type: String, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    approvedAt: { type: Date },
    rejectedAt: { type: Date },
  },
  { timestamps: true },
)

storageBookingSchema.index({ propertyId: 1, status: 1, startDate: 1, endDate: 1 })
storageBookingSchema.index({ farmerId: 1, createdAt: -1 })
storageBookingSchema.index({ ownerId: 1, createdAt: -1 })

export default mongoose.model('StorageBooking', storageBookingSchema)
