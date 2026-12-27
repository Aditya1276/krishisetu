import { useState } from 'react'
import { Check, MessageSquareReply, X } from 'lucide-react'
import { api } from '../services/api'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

function offerValueRupees(quantityKg, pricePerQuintalPaise) {
  return Math.round((quantityKg / 100) * pricePerQuintalPaise) / 100
}

export function OfferCard({ offer, userRole, onChanged }) {
  const [acceptedQuantityKg, setAcceptedQuantityKg] = useState(String(offer.termsHistory.at(-1).quantityKg))
  const [counterQuantityKg, setCounterQuantityKg] = useState(String(offer.termsHistory.at(-1).quantityKg))
  const [counterPrice, setCounterPrice] = useState(
    String(offer.termsHistory.at(-1).pricePerQuintalPaise / 100),
  )
  const [counterMessage, setCounterMessage] = useState('')
  const [counterOpen, setCounterOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  const currentTerms = offer.termsHistory.at(-1)
  const isRecipient = offer.status === 'OPEN' && currentTerms.proposedByRole !== userRole
  const otherParty = userRole === 'farmer' ? offer.buyerId?.name : offer.farmerId?.name
  const minAcceptedQuantity = offer.requirementId?.minQuantityPerFarmerKg || 0.01

  async function runAction(action, body = {}) {
    setBusy(true)
    setMessage('')
    setIsError(false)
    try {
      const response = await api.post(`/offers/${offer._id}/${action}`, body)
      if (action === 'accept') {
        const acceptedValue = currency.format(response.data.data.grossValuePaise / 100)
        setMessage(
          `Accepted ${response.data.data.offer.acceptedQuantityKg} kg. Estimated gross value: ${acceptedValue}.`,
        )
      } else if (action === 'reject') {
        setMessage('Offer rejected.')
      } else {
        setMessage('Counteroffer sent.')
        setCounterOpen(false)
      }
      await onChanged?.()
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not update this offer. Please try again.')
      setIsError(true)
    } finally {
      setBusy(false)
    }
  }

  function submitCounter(event) {
    event.preventDefault()
    runAction('counter', {
      quantityKg: Number(counterQuantityKg),
      pricePerQuintalRupees: Number(counterPrice),
      message: counterMessage,
    })
  }

  return (
    <article className="rounded-2xl border border-[#e5e9df] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#708075]">
            {userRole === 'farmer' ? 'Buyer offer' : 'Farmer offer'} · {otherParty || 'Marketplace user'}
          </p>
          <h3 className="mt-1 text-lg font-bold text-[#274331]">
            {offer.cropListingId?.crop || offer.requirementId?.crop || 'Crop offer'}
            {offer.cropListingId?.variety ? ` · ${offer.cropListingId.variety}` : ''}
          </h3>
        </div>
        <span className="rounded-full bg-[#eff5e9] px-3 py-1 text-xs font-bold text-[#497146]">
          {offer.status}
        </span>
      </div>
      <div className="mt-4 grid gap-3 rounded-xl bg-[#f5f7f1] p-4 text-sm sm:grid-cols-3">
        <p>
          <span className="block text-xs text-[#788579]">Latest quantity</span>
          <strong>{currentTerms.quantityKg.toLocaleString('en-IN')} kg</strong>
        </p>
        <p>
          <span className="block text-xs text-[#788579]">Price per quintal</span>
          <strong>{currency.format(currentTerms.pricePerQuintalPaise / 100)}</strong>
        </p>
        <p>
          <span className="block text-xs text-[#788579]">Estimated gross</span>
          <strong>
            {currency.format(offerValueRupees(currentTerms.quantityKg, currentTerms.pricePerQuintalPaise))}
          </strong>
        </p>
      </div>
      {offer.termsHistory.length > 1 && (
        <ol className="mt-4 space-y-2 border-l-2 border-[#e1e9dd] pl-4 text-xs text-[#718075]">
          {offer.termsHistory.map((term, index) => (
            <li key={`${term.createdAt}-${index}`}>
              {term.proposedByRole === userRole ? 'You' : userRole === 'farmer' ? 'Buyer' : 'Farmer'} proposed{' '}
              {term.quantityKg} kg at {currency.format(term.pricePerQuintalPaise / 100)} / quintal
              {term.message ? ` — ${term.message}` : ''}
            </li>
          ))}
        </ol>
      )}
      {offer.status === 'ACCEPTED' && (
        <p className="mt-4 text-sm font-semibold text-[#34784e]">
          Accepted: {offer.acceptedQuantityKg} kg at{' '}
          {currency.format(offer.acceptedPricePerQuintalPaise / 100)} / quintal
        </p>
      )}
      {isRecipient && (
        <div className="mt-4 space-y-3">
          <label className="field-label max-w-xs">
            <span>Accept quantity (kg)</span>
            <input
              className="field-input"
              type="number"
              required
              min={minAcceptedQuantity}
              max={currentTerms.quantityKg}
              step="0.01"
              value={acceptedQuantityKg}
              onChange={(event) => setAcceptedQuantityKg(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              className="button-primary"
              disabled={busy}
              onClick={() =>
                runAction('accept', {
                  acceptedQuantityKg: Number(acceptedQuantityKg),
                })
              }
            >
              <Check size={16} />
              Accept quantity
            </button>
            <button
              className="button-secondary"
              disabled={busy}
              onClick={() => setCounterOpen((open) => !open)}
            >
              <MessageSquareReply size={16} />
              Counteroffer
            </button>
            <button className="button-secondary" disabled={busy} onClick={() => runAction('reject')}>
              <X size={16} />
              Reject
            </button>
          </div>
          {counterOpen && (
            <form
              className="grid gap-3 rounded-xl border border-[#e5e9df] p-4 sm:grid-cols-2"
              onSubmit={submitCounter}
            >
              <label className="field-label">
                <span>Counter quantity (kg)</span>
                <input
                  className="field-input"
                  type="number"
                  required
                  min={minAcceptedQuantity}
                  max={offer.cropListingId?.quantityKg ?? currentTerms.quantityKg}
                  step="0.01"
                  required
                  value={counterQuantityKg}
                  onChange={(event) => setCounterQuantityKg(event.target.value)}
                />
              </label>
              <label className="field-label">
                <span>Counter price (₹ / quintal)</span>
                <input
                  className="field-input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={counterPrice}
                  onChange={(event) => setCounterPrice(event.target.value)}
                />
              </label>
              <label className="field-label sm:col-span-2">
                <span>Message (optional)</span>
                <textarea
                  className="field-input"
                  maxLength={500}
                  rows={2}
                  value={counterMessage}
                  onChange={(event) => setCounterMessage(event.target.value)}
                />
              </label>
              <button className="button-primary justify-self-start" disabled={busy}>
                Send counteroffer
              </button>
            </form>
          )}
        </div>
      )}
      {message && (
        <p className={`mt-3 text-sm ${isError ? 'text-[#a64b35]' : 'text-[#34784e]'}`} role="status">
          {message}
        </p>
      )}
      {!isRecipient && offer.status === 'OPEN' && (
        <p className="mt-4 text-sm text-[#718075]">Waiting for the other party to respond.</p>
      )}
    </article>
  )
}
