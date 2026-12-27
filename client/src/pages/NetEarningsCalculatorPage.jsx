import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { calculateNetEarningsComparison, calculateStorageCostRupees } from '../utils/netEarnings'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

const costInput = z.preprocess(
  (value) => (value === '' || value === undefined ? 0 : Number(value)),
  z.number().finite().nonnegative('Costs cannot be negative'),
)

const calculatorSchema = z.object({
  quantityKg: z.coerce.number().positive('Enter a quantity greater than zero'),
  immediatePricePerQuintalRupees: z.coerce.number().positive('Enter an expected price greater than zero'),
  laterPricePerQuintalRupees: z.coerce.number().positive('Enter an expected price greater than zero'),
  immediateCostsRupees: costInput,
  monthlyStorageRentRupees: costInput,
  storageMonths: z.coerce.number().int().min(1).max(36),
  otherStorageCostsRupees: costInput,
  laterTransportCostsRupees: costInput,
  otherLaterCostsRupees: costInput,
  estimatedLossPercent: z.coerce.number().min(0).max(100, 'Loss must be at most 100%'),
})

const fields = [
  { name: 'quantityKg', label: 'Crop quantity (kg)', min: '0.01', step: '0.01' },
  {
    name: 'immediatePricePerQuintalRupees',
    label: 'Expected price if sold now (₹ / quintal)',
    min: '0.01',
    step: '0.01',
  },
  {
    name: 'laterPricePerQuintalRupees',
    label: 'Estimated price if sold later (₹ / quintal)',
    min: '0.01',
    step: '0.01',
  },
  {
    name: 'immediateCostsRupees',
    label: 'Immediate transport and handling costs (₹)',
    min: '0',
    step: '0.01',
  },
  { name: 'monthlyStorageRentRupees', label: 'Storage rent per month (₹)', min: '0', step: '0.01' },
  { name: 'storageMonths', label: 'Storage rental duration (months)', min: '1', max: '36', step: '1' },
  { name: 'otherStorageCostsRupees', label: 'Other storage and handling costs (₹)', min: '0', step: '0.01' },
  { name: 'laterTransportCostsRupees', label: 'Transport costs if sold later (₹)', min: '0', step: '0.01' },
  { name: 'otherLaterCostsRupees', label: 'Other costs if sold later (₹)', min: '0', step: '0.01' },
  {
    name: 'estimatedLossPercent',
    label: 'Estimated crop loss while storing (%)',
    min: '0',
    max: '100',
    step: '0.1',
  },
]

export function NetEarningsCalculatorPage() {
  const [result, setResult] = useState(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(calculatorSchema),
    defaultValues: {
      quantityKg: '',
      immediatePricePerQuintalRupees: '',
      laterPricePerQuintalRupees: '',
      immediateCostsRupees: '',
      monthlyStorageRentRupees: '',
      storageMonths: '1',
      otherStorageCostsRupees: '',
      laterTransportCostsRupees: '',
      otherLaterCostsRupees: '',
      estimatedLossPercent: '',
    },
  })

  function calculate(values) {
    const storageCostsRupees = calculateStorageCostRupees(
      values.monthlyStorageRentRupees,
      values.storageMonths,
      values.otherStorageCostsRupees,
    )
    setResult({
      ...calculateNetEarningsComparison({ ...values, storageCostsRupees }),
      monthlyStorageRentRupees: values.monthlyStorageRentRupees,
      storageMonths: values.storageMonths,
      otherStorageCostsRupees: values.otherStorageCostsRupees,
    })
  }

  return (
    <section className="page-shell min-h-[600px] py-12 sm:py-16">
      <div className="max-w-3xl">
        <p className="eyebrow">Farmer decision tool</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#203e2c]">
          Compare estimated net earnings
        </h1>
        <p className="mt-3 leading-7 text-[#718075]">
          Compare selling now with storing the crop and selling later. Enter your own expected prices and
          costs, including a storage listing's monthly rent and rental duration; this calculator does not use
          live market prices.
        </p>
      </div>

      <form
        className="mt-8 grid gap-4 rounded-2xl border border-[#e5e9df] bg-white p-5 sm:grid-cols-2 sm:p-7"
        onSubmit={handleSubmit(calculate)}
      >
        {fields.map(({ name, label, min, max, step }) => {
          const inputRegistration = register(name)
          return (
            <label className="field-label" key={name}>
              <span>{label}</span>
              <input
                className="field-input"
                type="number"
                required={!name.endsWith('CostsRupees')}
                min={min}
                max={max}
                step={step}
                {...inputRegistration}
                onChange={(event) => {
                  setResult(null)
                  inputRegistration.onChange(event)
                }}
              />
              {errors[name] && <span className="field-error">{errors[name].message}</span>}
            </label>
          )
        })}
        <p className="text-xs leading-5 text-[#718075] sm:col-span-2">
          Leave a cost blank only if you expect it to be zero. Estimates exclude financing, taxes, quality
          discounts, and other costs you do not enter.
        </p>
        <button className="button-primary justify-self-start">Compare net earnings</button>
      </form>

      {result && (
        <section className="mt-8" aria-live="polite">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="eyebrow">Estimate from your inputs</p>
              <h2 className="mt-2 text-2xl font-bold text-[#274331]">
                {result.betterEstimate === 'store'
                  ? 'Storing has the higher estimated net'
                  : 'Selling now has the higher or equal estimated net'}
              </h2>
            </div>
            <p className="text-sm text-[#718075]">
              Difference: {currency.format(Math.abs(result.differenceRupees))}{' '}
              {result.differenceRupees >= 0 ? 'higher if stored' : 'higher if sold now'}
            </p>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <article className="rounded-2xl border border-[#e5e9df] bg-white p-5">
              <h3 className="font-bold">Sell now</h3>
              <p className="mt-3 text-sm text-[#718075]">
                Gross: {currency.format(result.immediateGrossRupees)}
              </p>
              <p className="mt-1 text-sm text-[#718075]">
                Entered costs: {currency.format(result.immediateCostsRupees)}
              </p>
              <p className="mt-4 text-2xl font-bold text-[#274331]">
                Net estimate: {currency.format(result.immediateNetRupees)}
              </p>
            </article>
            <article className="rounded-2xl border border-[#e5e9df] bg-white p-5">
              <h3 className="font-bold">Store, then sell later</h3>
              <p className="mt-3 text-sm text-[#718075]">
                Estimated sale quantity: {result.sellableQuantityKg.toLocaleString('en-IN')} kg
              </p>
              <p className="mt-1 text-sm text-[#718075]">Gross: {currency.format(result.laterGrossRupees)}</p>
              <p className="mt-1 text-sm text-[#718075]">
                Storage rent: {currency.format(result.monthlyStorageRentRupees)} × {result.storageMonths}{' '}
                month(s) = {currency.format(result.monthlyStorageRentRupees * result.storageMonths)}
              </p>
              <p className="mt-1 text-sm text-[#718075]">
                Other entered costs:{' '}
                {currency.format(
                  result.otherStorageCostsRupees +
                    result.laterTransportCostsRupees +
                    result.otherLaterCostsRupees,
                )}
              </p>
              <p className="mt-1 text-sm text-[#718075]">
                Total later costs: {currency.format(result.laterCostsRupees)}
              </p>
              <p className="mt-4 text-2xl font-bold text-[#274331]">
                Net estimate: {currency.format(result.laterNetRupees)}
              </p>
            </article>
          </div>
          <p className="mt-4 rounded-xl bg-[#f0f4e9] p-4 text-sm leading-6 text-[#536a58]">
            {result.breakEvenLaterPricePerQuintalRupees === null
              ? 'At 100% estimated crop loss, there is no sale quantity for a break-even later price.'
              : `With these costs and estimated losses, the later sale price needs to be about ${currency.format(result.breakEvenLaterPricePerQuintalRupees)} per quintal to match selling now.`}{' '}
            This is an estimate, not a price promise or storage suitability assessment.
          </p>
        </section>
      )}
      <p className="mt-8 text-sm text-[#718075]">
        <Link className="font-semibold text-[#34784e]" to="/crops">
          Browse crop listings
        </Link>{' '}
        · Estimates are not verified sale proceeds.
      </p>
    </section>
  )
}
