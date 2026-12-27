import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Sprout } from 'lucide-react'
import { useSelector } from 'react-redux'
import { api, imageUrl } from '../services/api'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

export function CropDetailsPage() {
  const { id } = useParams()
  const user = useSelector((state) => state.auth.user)
  const [listing, setListing] = useState(null)
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')
  const [offerQuantityKg, setOfferQuantityKg] = useState('')
  const [offerPrice, setOfferPrice] = useState('')
  const [sendingOffer, setSendingOffer] = useState(false)
  const [offerMessage, setOfferMessage] = useState('')
  const [offerError, setOfferError] = useState(false)

  useEffect(() => {
    let active = true
    api
      .get(`/crops/${id}`)
      .then(({ data }) => {
        if (!active) return
        setListing(data.data.listing)
        setOfferQuantityKg(String(data.data.listing.quantityKg))
        setOfferPrice(String(data.data.listing.pricePerQuintalPaise / 100))
        setStatus('ready')
      })
      .catch((error) => {
        if (!active) return
        setMessage(error.response?.data?.message || 'Could not load this crop listing.')
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [id])

  async function sendOffer(event) {
    event.preventDefault()
    setSendingOffer(true)
    setOfferMessage('')
    setOfferError(false)
    try {
      await api.post('/offers', {
        cropListingId: listing._id,
        quantityKg: Number(offerQuantityKg),
        pricePerQuintalRupees: Number(offerPrice),
      })
      setOfferMessage('Your purchase offer was sent. You can track it in your buyer workspace.')
    } catch (error) {
      setOfferMessage(error.response?.data?.message || 'Could not send your offer.')
      setOfferError(true)
    } finally {
      setSendingOffer(false)
    }
  }

  if (status === 'loading') {
    return <div className="page-shell py-24 text-center text-[#718075]">Loading crop details…</div>
  }

  if (status === 'error') {
    return (
      <section className="page-shell py-24 text-center">
        <h1 className="text-2xl font-bold">Crop listing unavailable</h1>
        <p className="mt-3 text-[#718075]">{message}</p>
        <Link className="button-primary mt-6" to="/crops">
          Browse crops
        </Link>
      </section>
    )
  }

  return (
    <section className="page-shell max-w-5xl py-12">
      <Link className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#5d7162]" to="/crops">
        <ArrowLeft size={16} />
        Back to crop listings
      </Link>
      <article className="grid gap-8 rounded-3xl border border-[#e5e9df] bg-white p-5 shadow-sm md:grid-cols-[1fr_1fr] md:p-8">
        <div>
          {listing.images?.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {listing.images.map((image, index) => (
                <img
                  className="aspect-[4/3] w-full rounded-2xl object-cover"
                  key={image}
                  src={imageUrl(image)}
                  alt={`${listing.crop} listing photo ${index + 1}`}
                />
              ))}
            </div>
          ) : (
            <div className="grid aspect-[4/3] place-items-center rounded-2xl bg-[#eff5e9] text-[#6b9164]">
              <Sprout size={56} strokeWidth={1.4} />
            </div>
          )}
        </div>
        <div className="py-2">
          <span className="rounded-full bg-[#eff5e9] px-3 py-1 text-xs font-bold text-[#497146]">
            {listing.crop}
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#203e2c]">
            {listing.variety || `${listing.crop} harvest`}
          </h1>
          <p className="mt-2 text-sm text-[#718075]">Listed by {listing.farmerId?.name || 'Farmer'}</p>
          <div className="mt-6 grid grid-cols-2 gap-4 rounded-2xl bg-[#f5f7f1] p-4">
            <div>
              <p className="text-xs text-[#788579]">Available quantity</p>
              <p className="mt-1 font-bold">
                {listing.quantity} {listing.unit}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#788579]">Farmer's expected price</p>
              <p className="mt-1 font-bold">
                {currency.format(listing.pricePerUnitRupees)} / {listing.unit}
              </p>
            </div>
            {listing.qualityGrade && (
              <div>
                <p className="text-xs text-[#788579]">Quality grade</p>
                <p className="mt-1 font-bold">{listing.qualityGrade}</p>
              </div>
            )}
            {listing.moisturePercent !== undefined && (
              <div>
                <p className="text-xs text-[#788579]">Moisture (reported)</p>
                <p className="mt-1 font-bold">{listing.moisturePercent}%</p>
              </div>
            )}
          </div>
          {listing.location?.district && (
            <p className="mt-5 flex items-center gap-2 text-sm text-[#627468]">
              <MapPin size={16} />
              {listing.location.district}, {listing.location.state}
            </p>
          )}
          {listing.description && (
            <p className="mt-5 whitespace-pre-wrap leading-7 text-[#596d5e]">{listing.description}</p>
          )}
          <p className="mt-6 rounded-xl border border-[#e9eee5] px-4 py-3 text-xs leading-5 text-[#7d897f]">
            This is a farmer-provided asking price, not a live market quote or guaranteed offer. Verify crop
            quality and agree on pickup, delivery, and payment terms directly.
          </p>
          {user?.role === 'buyer' && (
            <form className="mt-5 rounded-2xl border border-[#e5e9df] bg-[#fbfcf8] p-4" onSubmit={sendOffer}>
              <h2 className="font-bold text-[#274331]">Send a purchase offer</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="field-label">
                  <span>Quantity (kg)</span>
                  <input
                    className="field-input"
                    type="number"
                    min="0.01"
                    max={listing.quantityKg}
                    step="0.01"
                    required
                    value={offerQuantityKg}
                    onChange={(event) => setOfferQuantityKg(event.target.value)}
                  />
                </label>
                <label className="field-label">
                  <span>Offer price (₹ / quintal)</span>
                  <input
                    className="field-input"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={offerPrice}
                    onChange={(event) => setOfferPrice(event.target.value)}
                  />
                </label>
              </div>
              <button className="button-primary mt-4" disabled={sendingOffer}>
                {sendingOffer ? 'Sending…' : 'Send offer to farmer'}
              </button>
              {offerMessage && (
                <p
                  className={`mt-3 text-sm ${offerError ? 'text-[#a64b35]' : 'text-[#34784e]'}`}
                  role="status"
                >
                  {offerMessage}
                </p>
              )}
            </form>
          )}
          {!user && (
            <Link className="button-primary mt-5" to="/register?role=buyer">
              Create a buyer account to make an offer
            </Link>
          )}
        </div>
      </article>
    </section>
  )
}
