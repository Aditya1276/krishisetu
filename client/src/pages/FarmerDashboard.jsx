import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CirclePlus, Eye, Leaf, MapPin, PackageOpen, Pencil, Trash2 } from 'lucide-react'
import { useSelector } from 'react-redux'
import { api, imageUrl } from '../services/api'
import { OfferCard } from '../components/OfferCard'

export function FarmerDashboard() {
  const user = useSelector((state) => state.auth.user)
  const [listings, setListings] = useState([])
  const [offers, setOffers] = useState([])
  const [offerSort, setOfferSort] = useState('price')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)

  const loadListings = useCallback(async () => {
    try {
      const [listingResponse, offerResponse] = await Promise.all([
        api.get('/crops/my-listings'),
        api.get('/offers'),
      ])
      setListings(listingResponse.data.data.listings)
      setOffers(offerResponse.data.data.offers)
      setMessage('')
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not load your crop listings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadListings()
  }, [loadListings])

  function retryLoading() {
    setLoading(true)
    loadListings()
  }

  async function archiveListing(listing) {
    if (!window.confirm(`Remove your ${listing.crop} listing from the marketplace? It will be archived.`))
      return
    setDeletingId(listing._id)
    setMessage('')
    try {
      await api.delete(`/crops/${listing._id}`)
      setListings((currentListings) => currentListings.filter((item) => item._id !== listing._id))
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not archive this crop listing.')
    } finally {
      setDeletingId(null)
    }
  }

  if (user?.role !== 'farmer')
    return (
      <div className="page-shell py-20 text-center">
        <h1 className="text-2xl font-bold">Farmer tools are for farmer accounts</h1>
        <p className="mt-2 text-[#718075]">Your current role is {user?.role?.replace('_', ' ')}.</p>
        <Link className="button-primary mt-5" to="/crops">
          Browse crops
        </Link>
      </div>
    )

  return (
    <section className="page-shell min-h-[600px] py-12">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <p className="eyebrow">Farmer workspace</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Namaskar, {user.name.split(' ')[0]}</h1>
          <p className="mt-2 text-[#728075]">
            Keep your harvest details up to date and review your active listings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="button-secondary" to="/calculator">
            Compare net earnings
          </Link>
          <Link className="button-primary" to="/farmer/crops/new">
            <CirclePlus size={17} />
            Add a crop listing
          </Link>
        </div>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="stat-card">
          <span className="icon-bubble">
            <Leaf size={18} />
          </span>
          <span className="mt-4 text-sm text-[#748176]">Your listings</span>
          <strong className="mt-1 text-2xl">{listings.length}</strong>
        </div>
        <div className="stat-card">
          <span className="icon-bubble">
            <PackageOpen size={18} />
          </span>
          <span className="mt-4 text-sm text-[#748176]">Available listings</span>
          <strong className="mt-1 text-2xl">
            {listings.filter((item) => item.status === 'ACTIVE').length}
          </strong>
        </div>
        <div className="stat-card">
          <span className="icon-bubble">
            <MapPin size={18} />
          </span>
          <span className="mt-4 text-sm text-[#748176]">Preferred language</span>
          <strong className="mt-1 text-lg">
            {{ en: 'English', hi: 'हिन्दी', mr: 'मराठी' }[user.preferredLanguage] || 'English'}
          </strong>
        </div>
      </div>
      <div className="mt-10 flex items-center justify-between">
        <h2 className="text-xl font-bold">My crop listings</h2>
        <Link className="inline-flex items-center gap-2 text-sm font-bold text-[#34784e]" to="/crops">
          Browse marketplace
          <ArrowRight size={15} />
        </Link>
      </div>
      <div className="mt-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold">Offers for your crops</h2>
          <p className="mt-1 text-sm text-[#718075]">
            Compare offered quantity, price and estimated gross. Final transport and payment terms are agreed
            between you and the buyer.
          </p>
        </div>
        <label className="field-label sm:min-w-60">
          <span>Compare by</span>
          <select
            className="field-input"
            value={offerSort}
            onChange={(event) => setOfferSort(event.target.value)}
          >
            <option value="price">Highest price per quintal</option>
            <option value="value">Highest estimated gross</option>
            <option value="newest">Most recent</option>
          </select>
        </label>
      </div>
      {!loading && offers.length === 0 && (
        <div className="state-card mt-4 text-sm text-[#718075]">
          No crop offers yet. Offers from buyers and responses to buyer requirements will appear here.
        </div>
      )}
      {offers.length > 0 && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {[...offers]
            .sort((left, right) => {
              if (offerSort === 'newest') return new Date(right.updatedAt) - new Date(left.updatedAt)
              const leftTerms = left.termsHistory.at(-1)
              const rightTerms = right.termsHistory.at(-1)
              if (offerSort === 'value') {
                return (
                  rightTerms.quantityKg * rightTerms.pricePerQuintalPaise -
                  leftTerms.quantityKg * leftTerms.pricePerQuintalPaise
                )
              }
              return rightTerms.pricePerQuintalPaise - leftTerms.pricePerQuintalPaise
            })
            .map((offer) => (
              <OfferCard key={offer._id} offer={offer} userRole="farmer" onChanged={loadListings} />
            ))}
        </div>
      )}
      {loading && <p className="py-12 text-center text-sm text-[#748176]">Loading your listings…</p>}
      {message && (
        <div role="alert" className="state-card mt-5 text-sm text-[#9a4833]">
          {message}
          <button className="ml-3 font-bold underline" onClick={retryLoading}>
            Retry
          </button>
        </div>
      )}
      {!loading && !message && listings.length === 0 && (
        <div className="state-card mt-5 py-14 text-center">
          <Leaf className="mx-auto text-[#6c9a67]" size={34} />
          <h3 className="mt-4 font-bold">No crop listings yet</h3>
          <p className="mt-2 text-sm text-[#748176]">
            Add your first harvest listing to make it visible to buyers.
          </p>
          <Link className="button-primary mt-5" to="/farmer/crops/new">
            Create a listing
          </Link>
        </div>
      )}
      {listings.length > 0 && (
        <div className="mt-5 overflow-hidden rounded-2xl border border-[#e4e9df] bg-white">
          {listings.map((listing) => (
            <article
              key={listing._id}
              className="flex flex-col gap-4 border-b border-[#edf0e8] p-5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
            >
              {listing.images?.[0] && (
                <img
                  className="size-20 rounded-xl object-cover"
                  src={imageUrl(listing.images[0])}
                  alt={`${listing.crop} harvest`}
                />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold">
                    {listing.crop}
                    {listing.variety ? ` · ${listing.variety}` : ''}
                  </h3>
                  <span className="rounded-full bg-[#eef4e9] px-2.5 py-1 text-[11px] font-bold text-[#507546]">
                    {listing.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#748176]">
                  {listing.quantity} {listing.unit} · ₹{listing.pricePerUnitRupees.toLocaleString('en-IN')}{' '}
                  per {listing.unit}
                  {listing.location?.district ? ` · ${listing.location.district}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {listing.status === 'ACTIVE' && (
                  <Link
                    className="inline-flex items-center gap-1 text-sm font-bold text-[#34784e]"
                    to={`/crops/${listing._id}`}
                  >
                    <Eye size={15} />
                    View
                  </Link>
                )}
                {!['SOLD', 'EXPIRED', 'CANCELLED'].includes(listing.status) && (
                  <Link
                    className="inline-flex items-center gap-1 text-sm font-bold text-[#34784e]"
                    to="/farmer/crops/new"
                    state={{ listing }}
                  >
                    <Pencil size={15} />
                    Edit
                  </Link>
                )}
                {listing.status !== 'CANCELLED' && listing.status !== 'SOLD' && (
                  <button
                    className="inline-flex items-center gap-1 text-sm font-bold text-[#a64b35]"
                    onClick={() => archiveListing(listing)}
                    disabled={deletingId === listing._id}
                  >
                    <Trash2 size={15} />
                    {deletingId === listing._id ? 'Deleting…' : 'Delete'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
