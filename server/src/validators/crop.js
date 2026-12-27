import { z } from 'zod'

const locationSchema = z
  .object({
    village: z.string().trim().max(100).optional(),
    taluka: z.string().trim().max(100).optional(),
    district: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    pincode: z
      .string()
      .regex(/^\d{6}$/)
      .optional()
      .or(z.literal('')),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
  })
  .optional()

export const cropInputSchema = z
  .object({
    crop: z.string().trim().min(2).max(80),
    variety: z.string().trim().max(100).optional(),
    description: z.string().trim().max(2000).optional(),
    quantity: z.number().positive().max(10000000),
    unit: z.enum(['kg', 'quintal', 'tonne']),
    pricePerUnitRupees: z.number().positive().max(100000000),
    harvestDate: z.coerce.date().optional(),
    qualityGrade: z.string().trim().max(50).optional(),
    moisturePercent: z.number().min(0).max(100).optional(),
    location: locationSchema,
  })
  .superRefine(({ quantity, unit }, context) => {
    const kilogramsPerUnit = { kg: 1, quintal: 100, tonne: 1000 }[unit]
    if (Math.round(quantity * kilogramsPerUnit * 100) / 100 < 0.01) {
      context.addIssue({
        code: 'custom',
        path: ['quantity'],
        message: 'Quantity must normalize to at least 0.01 kg',
      })
    }
  })

export const cropQuerySchema = z
  .object({
    crop: z.string().trim().max(80).optional(),
    district: z.string().trim().max(100).optional(),
    minPricePerQuintal: z.coerce.number().min(0).max(100000000).optional(),
    maxPricePerQuintal: z.coerce.number().min(0).max(100000000).optional(),
    minQuantityKg: z.coerce.number().min(0).max(1000000000).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
    sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  })
  .superRefine((filters, context) => {
    if (
      filters.minPricePerQuintal !== undefined &&
      filters.maxPricePerQuintal !== undefined &&
      filters.minPricePerQuintal > filters.maxPricePerQuintal
    ) {
      context.addIssue({
        code: 'custom',
        path: ['maxPricePerQuintal'],
        message: 'Maximum price must be greater than or equal to minimum price',
      })
    }
  })
