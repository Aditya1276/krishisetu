import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateNetEarningsComparison, calculateStorageCostRupees } from '../src/utils/netEarnings.js'

const baseInputs = {
  quantityKg: 500,
  immediatePricePerQuintalRupees: 3000,
  laterPricePerQuintalRupees: 3400,
  immediateCostsRupees: 500,
  storageCostsRupees: 550,
  laterTransportCostsRupees: 300,
  otherLaterCostsRupees: 150,
  estimatedLossPercent: 10,
}

test('compares net earnings after crop loss and all user-entered costs', () => {
  const result = calculateNetEarningsComparison(baseInputs)

  assert.equal(result.immediateGrossRupees, 15000)
  assert.equal(result.immediateNetRupees, 14500)
  assert.equal(result.sellableQuantityKg, 450)
  assert.equal(result.laterGrossRupees, 15300)
  assert.equal(result.laterNetRupees, 14300)
  assert.equal(result.differenceRupees, -200)
  assert.equal(result.betterEstimate, 'sell_now')
  assert.equal(result.breakEvenLaterPricePerQuintalRupees, 3444.44)
})

test('identifies a higher later-sale estimate and handles a total-loss estimate', () => {
  const higherLaterNet = calculateNetEarningsComparison({
    ...baseInputs,
    laterPricePerQuintalRupees: 4000,
    estimatedLossPercent: 0,
    storageCostsRupees: 0,
    laterTransportCostsRupees: 0,
    otherLaterCostsRupees: 0,
  })
  assert.equal(higherLaterNet.betterEstimate, 'store')
  assert.equal(higherLaterNet.differenceRupees, 5500)

  const totalLoss = calculateNetEarningsComparison({ ...baseInputs, estimatedLossPercent: 100 })
  assert.equal(totalLoss.sellableQuantityKg, 0)
  assert.equal(totalLoss.breakEvenLaterPricePerQuintalRupees, null)
})

test('rejects invalid, negative-cost, and out-of-range loss inputs', () => {
  assert.throws(
    () => calculateNetEarningsComparison({ ...baseInputs, quantityKg: Number.NaN }),
    /valid number/,
  )
  assert.throws(
    () => calculateNetEarningsComparison({ ...baseInputs, storageCostsRupees: -1 }),
    /Costs cannot be negative/,
  )
  assert.throws(
    () => calculateNetEarningsComparison({ ...baseInputs, estimatedLossPercent: 101 }),
    /between 0 and 100/,
  )
})

test('calculates storage rent across the rental period and includes other charges', () => {
  assert.equal(calculateStorageCostRupees(4250.5, 3, 500), 13251.5)
  assert.throws(() => calculateStorageCostRupees(1000, 0, 0), /valid monthly rent/)
})
