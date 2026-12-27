import { z } from 'zod'

const propertyTypes = ['shop', 'godown', 'warehouse', 'storage_room']
const positiveKilogramsSchema = z
  .number()
  .positive()
  .max(1000000000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, {
    message: 'Capacity may use at most two decimal places',
  })

const locationSchema = z.object({
  village: z.string().trim().max(100).optional(),
  taluka: z.string().trim().max(100).optional(),
  district: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100).default('Maharashtra'),
  pincode: z
    .string()
    .regex(/^\d{6}$/)
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(300).optional(),
})

export const storagePropertyInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  propertyType: z.enum(propertyTypes),
  description: z.string().trim().max(2000).optional(),
  areaSqFt: z.number().positive().max(10000000).optional(),
  capacityKg: positiveKilogramsSchema,
  monthlyRentRupees: z
    .number()
    .positive()
    .max(100000000)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, {
      message: 'Monthly rent may use at most two decimal places',
    }),
  location: locationSchema,
})

export const storagePropertyQuerySchema = z
  .object({
    propertyType: z.enum(propertyTypes).optional(),
    district: z.string().trim().max(100).optional(),
    taluka: z.string().trim().max(100).optional(),
    minCapacityKg: z.coerce.number().positive().max(1000000000).optional(),
    minMonthlyRentRupees: z.coerce.number().min(0).max(100000000).optional(),
    maxMonthlyRentRupees: z.coerce.number().positive().max(100000000).optional(),
    startMonth: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .optional(),
    months: z.coerce.number().int().min(1).max(36).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
  })
  .superRefine(({ startMonth, months, minMonthlyRentRupees, maxMonthlyRentRupees }, context) => {
    if (Boolean(startMonth) !== Boolean(months)) {
      context.addIssue({
        code: 'custom',
        path: startMonth ? ['months'] : ['startMonth'],
        message: 'Choose both the rental start month and rental duration to check availability',
      })
    }
    if (startMonth) {
      const currentMonth = new Date().toISOString().slice(0, 7)
      if (startMonth < currentMonth) {
        context.addIssue({
          code: 'custom',
          path: ['startMonth'],
          message: 'Rental start month cannot be in the past',
        })
      }
    }
    if (
      minMonthlyRentRupees !== undefined &&
      maxMonthlyRentRupees !== undefined &&
      minMonthlyRentRupees > maxMonthlyRentRupees
    ) {
      context.addIssue({
        code: 'custom',
        path: ['maxMonthlyRentRupees'],
        message: 'Maximum monthly rent must be greater than or equal to minimum rent',
      })
    }
  })

const rentalPeriodSchema = z.object({
  startMonth: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose a valid rental start month')
    .refine((month) => month >= new Date().toISOString().slice(0, 7), {
      message: 'Rental start month cannot be in the past',
    }),
  months: z.number().int().min(1).max(36),
})

export const storageBookingInputSchema = rentalPeriodSchema.extend({
  requiredCapacityKg: z.number().positive().max(1000000000),
  message: z.string().trim().max(500).optional(),
})

export const storageBookingDecisionSchema = z.object({
  response: z.string().trim().max(500).optional(),
})
