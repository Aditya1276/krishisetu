import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeQuantityAndPrice } from '../src/utils/units.js'
import { cropInputSchema } from '../src/validators/crop.js'

test('normalizes kilograms, quintals, and tonnes to kilograms', () => {
  assert.equal(normalizeQuantityAndPrice(250, 'kg', 42).quantityKg, 250)
  assert.equal(normalizeQuantityAndPrice(2.5, 'quintal', 4200).quantityKg, 250)
  assert.equal(normalizeQuantityAndPrice(0.25, 'tonne', 42000).quantityKg, 250)
})

test('normalizes prices to integer paise per quintal', () => {
  assert.equal(normalizeQuantityAndPrice(10, 'kg', 42.25).pricePerQuintalPaise, 422500)
  assert.equal(normalizeQuantityAndPrice(1, 'quintal', 4225).pricePerQuintalPaise, 422500)
  assert.equal(normalizeQuantityAndPrice(1, 'tonne', 42250).pricePerQuintalPaise, 422500)
})

test('rejects invalid quantity, price, and unit values', () => {
  assert.throws(() => normalizeQuantityAndPrice(0, 'kg', 50), /Quantity/)
  assert.throws(() => normalizeQuantityAndPrice(1, 'bag', 50), /unit/)
  assert.throws(() => normalizeQuantityAndPrice(1, 'kg', Number.NaN), /Price/)
})

test('crop listing quantities cannot round down to zero kilograms', () => {
  const parsed = cropInputSchema.safeParse({
    crop: 'Rice',
    quantity: 0.001,
    unit: 'kg',
    pricePerUnitRupees: 1,
  })
  assert.equal(parsed.success, false)
  assert.match(parsed.error.issues[0].message, /at least 0.01 kg/)
})
