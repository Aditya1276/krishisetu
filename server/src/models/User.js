import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['farmer', 'buyer', 'storage_owner', 'admin'], required: true },
    preferredLanguage: { type: String, enum: ['en', 'hi', 'mr'], default: 'en' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    district: { type: String, trim: true, maxlength: 100 },
  },
  { timestamps: true },
)

export default mongoose.model('User', userSchema)
