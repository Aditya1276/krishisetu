function roundRupees(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100
}

export function calculateStorageCostRupees(monthlyRentRupees, months, otherStorageCostsRupees = 0) {
  if (
    !Number.isFinite(monthlyRentRupees) ||
    !Number.isInteger(months) ||
    !Number.isFinite(otherStorageCostsRupees) ||
    monthlyRentRupees < 0 ||
    months < 1 ||
    months > 36 ||
    otherStorageCostsRupees < 0
  ) {
    throw new RangeError('Enter a valid monthly rent, rental duration, and storage cost')
  }
  return roundRupees(monthlyRentRupees * months + otherStorageCostsRupees)
}

export function calculateNetEarningsComparison({
  quantityKg,
  immediatePricePerQuintalRupees,
  laterPricePerQuintalRupees,
  immediateCostsRupees,
  storageCostsRupees,
  laterTransportCostsRupees,
  otherLaterCostsRupees,
  estimatedLossPercent,
}) {
  const values = [
    quantityKg,
    immediatePricePerQuintalRupees,
    laterPricePerQuintalRupees,
    immediateCostsRupees,
    storageCostsRupees,
    laterTransportCostsRupees,
    otherLaterCostsRupees,
    estimatedLossPercent,
  ]
  if (values.some((value) => !Number.isFinite(value))) {
    throw new RangeError('Enter a valid number for every calculator input')
  }
  if (quantityKg <= 0 || immediatePricePerQuintalRupees <= 0 || laterPricePerQuintalRupees <= 0) {
    throw new RangeError('Quantity and both prices must be greater than zero')
  }
  if (values.slice(3, 7).some((value) => value < 0)) {
    throw new RangeError('Costs cannot be negative')
  }
  if (estimatedLossPercent < 0 || estimatedLossPercent > 100) {
    throw new RangeError('Estimated crop loss must be between 0 and 100 percent')
  }

  const immediateGrossRupees = (quantityKg / 100) * immediatePricePerQuintalRupees
  const immediateNetRupees = immediateGrossRupees - immediateCostsRupees
  const sellableQuantityKg = quantityKg * (1 - estimatedLossPercent / 100)
  const laterGrossRupees = (sellableQuantityKg / 100) * laterPricePerQuintalRupees
  const laterCostsRupees = storageCostsRupees + laterTransportCostsRupees + otherLaterCostsRupees
  const laterNetRupees = laterGrossRupees - laterCostsRupees
  const breakEvenLaterPricePerQuintalRupees =
    sellableQuantityKg > 0 ? (immediateNetRupees + laterCostsRupees) / (sellableQuantityKg / 100) : null

  return {
    quantityKg,
    sellableQuantityKg: roundRupees(sellableQuantityKg),
    immediateGrossRupees: roundRupees(immediateGrossRupees),
    immediateCostsRupees: roundRupees(immediateCostsRupees),
    immediateNetRupees: roundRupees(immediateNetRupees),
    laterGrossRupees: roundRupees(laterGrossRupees),
    laterCostsRupees: roundRupees(laterCostsRupees),
    laterNetRupees: roundRupees(laterNetRupees),
    differenceRupees: roundRupees(laterNetRupees - immediateNetRupees),
    breakEvenLaterPricePerQuintalRupees:
      breakEvenLaterPricePerQuintalRupees === null ? null : roundRupees(breakEvenLaterPricePerQuintalRupees),
    betterEstimate: laterNetRupees > immediateNetRupees ? 'store' : 'sell_now',
  }
}
