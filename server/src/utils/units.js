export const kilogramsPerUnit = Object.freeze({
  kg: 1,
  quintal: 100,
  tonne: 1000,
})

export function quantityToKilograms(quantity, unit) {
  const kilograms = kilogramsPerUnit[unit]
  if (!Number.isFinite(quantity) || quantity <= 0) throw new RangeError('Quantity must be greater than zero')
  if (!kilograms) throw new RangeError('Unsupported crop quantity unit')
  return Math.round(quantity * kilograms * 100) / 100
}

export function priceToPaisePerQuintal(pricePerUnitRupees, unit) {
  const kilograms = kilogramsPerUnit[unit]
  if (!Number.isFinite(pricePerUnitRupees) || pricePerUnitRupees <= 0) {
    throw new RangeError('Price must be greater than zero')
  }
  if (!kilograms) throw new RangeError('Unsupported crop quantity unit')
  return Math.round(pricePerUnitRupees * 100 * (100 / kilograms))
}

export function normalizeQuantityAndPrice(quantity, unit, pricePerUnitRupees) {
  return {
    quantityKg: quantityToKilograms(quantity, unit),
    pricePerQuintalPaise: priceToPaisePerQuintal(pricePerUnitRupees, unit),
  }
}

export function quantityFromKilograms(quantityKg, unit) {
  const kilograms = kilogramsPerUnit[unit]
  if (!kilograms) throw new RangeError('Unsupported crop quantity unit')
  const precision = 10 ** (2 + Math.log10(kilograms))
  return Math.round((quantityKg / kilograms) * precision) / precision
}

export function calculateGrossValuePaise(quantityKg, pricePerQuintalPaise) {
  return Math.round((quantityKg / 100) * pricePerQuintalPaise)
}
