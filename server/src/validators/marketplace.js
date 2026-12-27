import { z } from 'zod'

const quantitySchema = z
  .number()
  .positive()
  .max(100000000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, {
    message: 'Quantity may use at most two decimal places',
  })

const priceSchema = z.number().positive().max(100000000)

export const requirementInputSchema = z
  .object({
    crop: z.string().trim().min(2).max(80),
    quantity: z.number().positive().max(10000000),
    unit: z.enum(['kg', 'quintal', 'tonne']),
    minQuantityPerFarmer: z.number().positive().max(10000000),
    maxQuantityPerFarmer: z.number().positive().max(10000000),
    pricePerQuintalRupees: priceSchema,
    qualityGrade: z.string().trim().max(50).optional(),
    maxMoisturePercent: z.number().min(0).max(100).optional(),
    pickupDelivery: z.enum(['pickup', 'delivery', 'either']),
    paymentTerms: z.string().trim().max(300).optional(),
    location: z.object({
      district: z.string().trim().min(2).max(100),
      state: z.string().trim().min(2).max(100).default('Maharashtra'),
    }),
    expiresAt: z.coerce.date(),
  })
  .superRefine((requirement, context) => {
    const factor = { kg: 1, quintal: 100, tonne: 1000 }[requirement.unit]
    if (requirement.minQuantityPerFarmer > requirement.maxQuantityPerFarmer) {
      context.addIssue({
        code: 'custom',
        path: ['maxQuantityPerFarmer'],
        message: 'Maximum quantity per farmer must be at least the minimum quantity',
      })
    }
    if (requirement.maxQuantityPerFarmer * factor > requirement.quantity * factor) {
      context.addIssue({
        code: 'custom',
        path: ['maxQuantityPerFarmer'],
        message: 'Maximum quantity per farmer cannot exceed the total requirement',
      })
    }
    if (requirement.expiresAt <= new Date()) {
      context.addIssue({
        code: 'custom',
        path: ['expiresAt'],
        message: 'Expiry date must be in the future',
      })
    }
  })

export const requirementQuerySchema = z.object({
  crop: z.string().trim().max(80).optional(),
  district: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
})

export const offerInputSchema = z.object({
  cropListingId: z.string().regex(/^[a-f\d]{24}$/i),
  quantityKg: quantitySchema,
  pricePerQuintalRupees: priceSchema,
  message: z.string().trim().max(500).optional(),
})

export const counterOfferInputSchema = z.object({
  quantityKg: quantitySchema,
  pricePerQuintalRupees: priceSchema,
  message: z.string().trim().max(500).optional(),
})

export const acceptOfferInputSchema = z.object({
  acceptedQuantityKg: quantitySchema.optional(),
})
