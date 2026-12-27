import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { api, apiConfigured } from '../services/api'
import { sampleBuyerRequirements } from '../data/sampleMarketplace'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

function FarmerRequirementOffer({ requirement, listings }) {
  const matchingListings = listings.filter((listing) => {
    const cropMatches = listing.crop.toLocaleLowerCase('en') === requirement.crop.toLocaleLowerCase('en')
    const gradeMatches =
      !requirement.qualityGrade ||
      listing.qualityGrade?.toLocaleLowerCase('en') === requirement.qualityGrade.toLocaleLowerCase('en')
    const moistureMatches =
      requirement.maxMoisturePercent === undefined ||
      (listing.moisturePercent !== undefined && listing.moisturePercent <= requirement.maxMoisturePercent)
    return listing.status === 'ACTIVE' && cropMatches && gradeMatches && moistureMatches
  })
  const [chosenListingId, setChosenListingId] = useState('')
  const [quantityKg, setQuantityKg] = useState(() =>
    String(
      Math.min(
        requirement.maxQuantityPerFarmerKg,
        requirement.remainingQuantityKg,
        matchingListings[0]?.quantityKg || 0,
      ),
    ),
  )
  const [pricePerQuintalRupees, setPricePerQuintalRupees] = useState(
    String(requirement.pricePerQuintalPaise / 100),
  )
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const listingId = matchingListings.some((listing) => listing._id === chosenListingId)
    ? chosenListingId
    : matchingListings[0]?._id || ''
  const selectedListing = matchingListings.find((listing) => listing._id === listingId)

  async function submitOffer(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setIsError(false)
    try {
      await api.post(`/requirements/${requirement._id}/offers`, {
        cropListingId: listingId,
        quantityKg: Number(quantityKg),
        pricePerQuintalRupees: Number(pricePerQuintalRupees),
      })
      setMessage('Your offer was sent to the buyer.')
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not send your offer.')
      setIsError(true)
    } finally {
      setBusy(false)
    }
  }

  if (matchingListings.length === 0) {
    return (
      <p className="mt-4 text-sm text-[#718075]">
        Add an active {requirement.crop} listing that meets the quality details to respond.
      </p>
    )
  }

  return (
    <form
      className="mt-4 grid gap-3 rounded-xl border border-[#e5e9df] p-4 sm:grid-cols-2"
      onSubmit={submitOffer}
    >
      <label className="field-label sm:col-span-2">
        <span>Your matching crop listing</span>
        <select
          className="field-input"
          value={listingId}
          onChange={(event) => {
            setChosenListingId(event.target.value)
            const nextListing = matchingListings.find((listing) => listing._id === event.target.value)
            if (nextListing) {
              setQuantityKg(
                String(
                  Math.min(
                    requirement.maxQuantityPerFarmerKg,
                    nextListing.quantityKg,
                    requirement.remainingQuantityKg,
                  ),
                ),
              )
            }
          }}
        >
          {matchingListings.map((listing) => (
            <option key={listing._id} value={listing._id}>
              {listing.crop}
              {listing.variety ? ` · ${listing.variety}` : ''} — {listing.quantityKg} kg available
            </option>
          ))}
        </select>
      </label>
      <label className="field-label">
        <span>Offer quantity (kg)</span>
        <input
          className="field-input"
          type="number"
          min={requirement.minQuantityPerFarmerKg}
          max={Math.min(
            requirement.maxQuantityPerFarmerKg,
            requirement.remainingQuantityKg,
            selectedListing?.quantityKg || requirement.maxQuantityPerFarmerKg,
          )}
          step="0.01"
          required
          value={quantityKg}
          onChange={(event) => setQuantityKg(event.target.value)}
        />
      </label>
      <label className="field-label">
        <span>Your price (₹ / quintal)</span>
        <input
          className="field-input"
          type="number"
          min="0.01"
          step="0.01"
          required
          value={pricePerQuintalRupees}
          onChange={(event) => setPricePerQuintalRupees(event.target.value)}
        />
      </label>
      <button className="button-primary justify-self-start" disabled={busy || !selectedListing}>
        {busy ? 'Sending…' : 'Send offer'}
      </button>
      {message && (
        <p className={`self-center text-sm ${isError ? 'text-[#a64b35]' : 'text-[#34784e]'}`} role="status">
          {message}
        </p>
      )}
    </form>
  )
}

export function RequirementsPage() {
  const user = useSelector((state) => state.auth.user)
  const [crop, setCrop] = useState('')
  const [district, setDistrict] = useState('')
  const [requirements, setRequirements] = useState([])
  const [listings, setListings] = useState([])
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState({ pages: 0, total: 0 })
  const isFarmer = user?.role === 'farmer'

  const loadRequirements = useCallback(
    async (filters = {}, pageNumber = 1) => {
      setStatus('loading')
      setMessage('')
      try {
        const request = api.get('/requirements', { params: { ...filters, page: pageNumber, limit: 50 } })
        const listingRequest = isFarmer ? api.get('/crops/my-listings') : Promise.resolve(null)
        const [requirementsResponse, listingsResponse] = await Promise.all([request, listingRequest])
        setRequirements(requirementsResponse.data.data.requirements)
        setPage(pageNumber)
        setMeta(requirementsResponse.data.meta)
        setListings(listingsResponse?.data.data.listings || [])
        setStatus(requirementsResponse.data.data.requirements.length ? 'ready' : 'empty')
      } catch (error) {
        setMessage(error.response?.data?.message || 'Could not load buyer requirements.')
        setStatus('error')
      }
    },
    [isFarmer],
  )

  useEffect(() => {
    if (!apiConfigured) {
      setStatus('empty')
      return
    }
    loadRequirements()
  }, [loadRequirements])

  const activeRequirements = useMemo(
    () =>
      requirements.filter(
        (requirement) => requirement.remainingQuantityKg >= requirement.minQuantityPerFarmerKg,
      ),
    [requirements],
  )

  function search(event) {
    event.preventDefault()
    loadRequirements({ crop: crop.trim() || undefined, district: district.trim() || undefined }, 1)
  }

  return (
    <section className="page-shell min-h-[550px] py-12 sm:py-16">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Buyer marketplace</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#203e2c]">
            Open purchase requirements
          </h1>
          <p className="mt-3 max-w-xl text-[#718075]">
            Buyers publish crop, quantity and delivery needs. Farmers can respond from matching active
            listings.
          </p>
        </div>
        {user?.role === 'buyer' && (
          <Link className="button-primary" to="/buyer">
            Manage buyer requirements
          </Link>
        )}
        {!user && (
          <Link className="button-primary" to="/register?role=farmer">
            Join as a farmer
          </Link>
        )}
      </div>
      <aside className="mt-6 rounded-2xl border border-dashed border-[#d9c997] bg-[#fffdf5] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-[#594b2a]">Examples: buyers looking to purchase</h2>
          <span className="rounded-full bg-[#f4ecd4] px-3 py-1 text-xs font-bold text-[#746033]">
            SAMPLE DATA · NOT LIVE REQUESTS
          </span>
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          {sampleBuyerRequirements.map((requirement) => (
            <article className="rounded-xl border border-[#eee7d4] bg-white p-4" key={requirement.crop}>
              <p className="text-xs font-bold uppercase tracking-wide text-[#718075]">{requirement.buyer}</p>
              <h3 className="mt-2 text-lg font-bold text-[#294333]">
                {requirement.crop} · {requirement.quantityKg.toLocaleString('en-IN')} kg
              </h3>
              <p className="mt-1 font-semibold text-[#365b41]">
                Target ₹{requirement.pricePerQuintalRupees.toLocaleString('en-IN')} / quintal
              </p>
              <p className="mt-2 text-sm text-[#738176]">
                {requirement.minQuantityPerFarmerKg.toLocaleString('en-IN')}–
                {requirement.maxQuantityPerFarmerKg.toLocaleString('en-IN')} kg per farmer ·{' '}
                {requirement.district}
              </p>
              <p className="mt-1 text-xs text-[#879287]">
                {requirement.qualityGrade}
                {requirement.maxMoisturePercent !== undefined
                  ? ` · max ${requirement.maxMoisturePercent}% moisture`
                  : ''}{' '}
                · {requirement.pickupDelivery}
              </p>
            </article>
          ))}
        </div>
        <p className="mt-3 text-xs text-[#879287]">
          Illustrative examples only. Prices, buyers, and quantities are not verified or available for
          purchase.
        </p>
      </aside>
      <form
        className="mt-7 grid gap-3 rounded-2xl border border-[#e5e9df] bg-white p-4 sm:grid-cols-3"
        onSubmit={search}
      >
        <label className="field-label">
          <span>Crop</span>
          <input
            className="field-input"
            value={crop}
            onChange={(event) => setCrop(event.target.value)}
            placeholder="e.g. soybean"
          />
        </label>
        <label className="field-label">
          <span>District</span>
          <input
            className="field-input"
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
            placeholder="e.g. Amravati"
          />
        </label>
        <button className="button-primary self-end">Search requirements</button>
      </form>
      {status === 'loading' && (
        <p className="py-14 text-center text-sm text-[#718075]">Loading requirements…</p>
      )}
      {status === 'error' && (
        <div className="state-card mt-5 text-sm text-[#a64b35]" role="alert">
          {message}
          <button className="ml-3 font-bold underline" onClick={() => loadRequirements()}>
            Try again
          </button>
        </div>
      )}
      {status === 'empty' && (
        <div className="state-card mt-5 py-12 text-center">
          <h2 className="text-lg font-bold">
            {apiConfigured ? 'No open requirements match' : 'Live buyer requests are not connected yet'}
          </h2>
          <p className="mt-2 text-sm text-[#718075]">
            {apiConfigured
              ? 'Try another crop or district, or check back later.'
              : 'The buyer requests above are examples; connect the API to browse live requests.'}
          </p>
        </div>
      )}
      {status === 'ready' && (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {activeRequirements.map((requirement) => (
            <article className="rounded-2xl border border-[#e5e9df] bg-white p-5" key={requirement._id}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="rounded-full bg-[#eff5e9] px-3 py-1 text-xs font-bold text-[#497146]">
                    {requirement.crop}
                  </span>
                  <h2 className="mt-3 text-lg font-bold text-[#274331]">
                    {requirement.remainingQuantityKg.toLocaleString('en-IN')} kg wanted
                  </h2>
                </div>
                <span className="text-right text-xs text-[#718075]">
                  Expires
                  <br />
                  {new Date(requirement.expiresAt).toLocaleDateString('en-IN')}
                </span>
              </div>
              <p className="mt-3 font-semibold text-[#365b41]">
                Target {currency.format(requirement.pricePerQuintalPaise / 100)} / quintal
              </p>
              <p className="mt-2 text-sm text-[#718075]">
                {requirement.location.district}, {requirement.location.state} · {requirement.pickupDelivery}
              </p>
              <p className="mt-1 text-sm text-[#718075]">
                {requirement.minQuantityPerFarmerKg}–{requirement.maxQuantityPerFarmerKg} kg per farmer
                {requirement.qualityGrade ? ` · Grade ${requirement.qualityGrade}` : ''}
                {requirement.maxMoisturePercent !== undefined
                  ? ` · Max moisture ${requirement.maxMoisturePercent}%`
                  : ''}
              </p>
              {requirement.paymentTerms && (
                <p className="mt-2 text-xs text-[#718075]">Payment: {requirement.paymentTerms}</p>
              )}
              <p className="mt-3 text-xs text-[#718075]">Buyer: {requirement.buyerId?.name || 'Buyer'}</p>
              {isFarmer && <FarmerRequirementOffer requirement={requirement} listings={listings} />}
              {!user && (
                <Link className="button-secondary mt-4" to="/register?role=farmer">
                  Sign in as a farmer to offer
                </Link>
              )}
            </article>
          ))}
        </div>
      )}
      {status === 'ready' && meta.pages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-4" aria-label="Buyer requirement pages">
          <button
            className="button-secondary"
            disabled={page <= 1}
            onClick={() =>
              loadRequirements(
                { crop: crop.trim() || undefined, district: district.trim() || undefined },
                page - 1,
              )
            }
          >
            Previous
          </button>
          <span className="text-sm text-[#657568]">
            Page {page} of {meta.pages} · {meta.total} requirements
          </span>
          <button
            className="button-secondary"
            disabled={page >= meta.pages}
            onClick={() =>
              loadRequirements(
                { crop: crop.trim() || undefined, district: district.trim() || undefined },
                page + 1,
              )
            }
          >
            Next
          </button>
        </nav>
      )}
      {isFarmer && (
        <p className="mt-8 text-sm text-[#718075]">
          Your sent offers and buyer responses appear in your{' '}
          <Link className="font-semibold text-[#34784e]" to="/farmer">
            farmer dashboard
          </Link>
          .
        </p>
      )}
      {status === 'ready' && activeRequirements.length === 0 && (
        <p className="mt-4 text-sm text-[#718075]">No requirements currently accept farmer quantities.</p>
      )}
    </section>
  )
}
