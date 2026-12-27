import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, Search, Sprout } from 'lucide-react'
import { api, apiConfigured, imageUrl } from '../services/api'
import { sampleCropListings } from '../data/sampleMarketplace'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function CropsPage() {
  const [crop, setCrop] = useState('')
  const [district, setDistrict] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [minimumQuantity, setMinimumQuantity] = useState('')
  const [sort, setSort] = useState('newest')
  const [submittedFilters, setSubmittedFilters] = useState({})
  const [listings, setListings] = useState([])
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState({ page: 1, pages: 0, total: 0 })
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')

  const loadListings = useCallback(async (filters, pageNumber) => {
    try {
      const { data } = await api.get('/crops', {
        params: { ...filters, page: pageNumber, limit: 12 },
      })
      setListings(data.data.listings)
      setMeta(data.meta)
      setStatus(data.data.listings.length ? 'ready' : 'empty')
    } catch (error) {
      const details = error.response?.data?.errors?.join('. ')
      setMessage(
        details || error.response?.data?.message || 'Could not load crop listings. Please try again.',
      )
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    if (!apiConfigured) {
      setStatus('empty')
      return
    }
    loadListings({}, 1)
  }, [loadListings])

  function searchListings(event) {
    event.preventDefault()
    const filters = {
      crop: crop.trim() || undefined,
      district: district.trim() || undefined,
      minPricePerQuintal: minPrice || undefined,
      maxPricePerQuintal: maxPrice || undefined,
      minQuantityKg: minimumQuantity || undefined,
      sort,
    }
    setMessage('')
    setSubmittedFilters(filters)
    setPage(1)
    setStatus('loading')
    loadListings(filters, 1)
  }

  function changePage(nextPage) {
    setPage(nextPage)
    setStatus('loading')
    loadListings(submittedFilters, nextPage)
  }

  return (
    <section className="page-shell min-h-[550px] py-12 sm:py-16">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Crop marketplace</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#203e2c]">Browse harvests</h1>
          <p className="mt-3 max-w-xl text-[#718075]">
            Explore active farmer listings. Location details are shown at district level for privacy.
          </p>
        </div>
        <Link className="button-primary" to="/register?role=farmer">
          List your crop
          <ArrowRight size={16} />
        </Link>
      </div>
      <aside className="mt-6 rounded-2xl border border-dashed border-[#d9c997] bg-[#fffdf5] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-[#594b2a]">Example crop listings</h2>
          <span className="rounded-full bg-[#f4ecd4] px-3 py-1 text-xs font-bold text-[#746033]">
            SAMPLE DATA · NOT LIVE OFFERS
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {sampleCropListings.map((listing) => (
            <article className="rounded-xl border border-[#eee7d4] bg-white p-4" key={listing.crop}>
              <p className="text-xs font-bold uppercase tracking-wide text-[#718075]">{listing.crop}</p>
              <h3 className="mt-1 font-bold text-[#294333]">{listing.variety}</h3>
              <p className="mt-2 text-sm text-[#738176]">
                {listing.quantity} {listing.unit} · {listing.district}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#365b41]">
                {currency.format(listing.pricePerUnitRupees)} / {listing.unit}
              </p>
              <p className="mt-2 text-xs text-[#879287]">Listed by {listing.farmer}</p>
            </article>
          ))}
        </div>
      </aside>
      <form
        className="mt-8 grid gap-3 rounded-2xl border border-[#e5e9df] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={searchListings}
      >
        <label className="field-label">
          <span>Crop</span>
          <input
            className="field-input"
            placeholder="Try cotton, soybean…"
            value={crop}
            onChange={(event) => setCrop(event.target.value)}
          />
        </label>
        <label className="field-label">
          <span>District</span>
          <input
            className="field-input"
            placeholder="e.g. Amravati"
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
          />
        </label>
        <label className="field-label">
          <span>Minimum ₹ / quintal</span>
          <input
            className="field-input"
            type="number"
            min="0"
            step="any"
            value={minPrice}
            onChange={(event) => setMinPrice(event.target.value)}
          />
        </label>
        <label className="field-label">
          <span>Maximum ₹ / quintal</span>
          <input
            className="field-input"
            type="number"
            min="0"
            step="any"
            value={maxPrice}
            onChange={(event) => setMaxPrice(event.target.value)}
          />
        </label>
        <label className="field-label">
          <span>Minimum quantity (kg)</span>
          <input
            className="field-input"
            type="number"
            min="0"
            step="any"
            value={minimumQuantity}
            onChange={(event) => setMinimumQuantity(event.target.value)}
          />
        </label>
        <label className="field-label">
          <span>Sort by</span>
          <select className="field-input" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="newest">Newest</option>
            <option value="price_asc">Lowest expected price</option>
            <option value="price_desc">Highest expected price</option>
          </select>
        </label>
        <button className="button-primary self-end lg:col-span-2">
          <Search size={17} />
          Search listings
        </button>
      </form>
      {status === 'loading' && (
        <p className="py-16 text-center text-sm text-[#738176]">Loading available harvests…</p>
      )}
      {status === 'error' && (
        <div className="state-card mt-8 text-center">
          <p className="font-semibold">{message}</p>
          <button
            onClick={() => {
              setStatus('loading')
              loadListings(submittedFilters, page)
            }}
            className="button-secondary mt-4"
          >
            Try again
          </button>
        </div>
      )}
      {status === 'empty' && (
        <div className="state-card mt-8 py-16 text-center">
          <Sprout className="mx-auto text-[#6c9a67]" size={38} />
          <h2 className="mt-4 text-xl font-bold">
            {apiConfigured ? 'No matching listings yet' : 'Live crop listings are not connected yet'}
          </h2>
          <p className="mt-2 text-sm text-[#748176]">
            {apiConfigured
              ? 'Try another crop or district, or check back later.'
              : 'The crop examples above are illustrative; connect the API to browse live listings.'}
          </p>
        </div>
      )}
      {status === 'ready' && (
        <>
          <p className="mt-6 text-sm text-[#738176]">{meta.total} matching listings</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
              <article className="crop-card" key={listing._id}>
                {listing.images?.[0] && (
                  <Link to={`/crops/${listing._id}`} aria-label={`View ${listing.crop} photos`}>
                    <img
                      className="mb-4 h-40 w-full rounded-xl object-cover"
                      src={imageUrl(listing.images[0])}
                      alt={`${listing.crop}${listing.variety ? ` ${listing.variety}` : ''} harvest`}
                    />
                  </Link>
                )}
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full bg-[#eff5e9] px-3 py-1 text-xs font-bold text-[#497146]">
                    {listing.crop}
                  </span>
                  <span className="text-xs text-[#879287]">
                    {listing.status.toLowerCase().replace('_', ' ')}
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-bold text-[#294333]">
                  {listing.variety || `${listing.crop} harvest`}
                </h2>
                <p className="mt-1 text-sm text-[#738176]">Listed by {listing.farmerId?.name || 'Farmer'}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#edf0e8] pt-4">
                  <div>
                    <p className="text-xs text-[#869286]">Available</p>
                    <p className="mt-1 font-semibold">
                      {listing.quantity} {listing.unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#869286]">Expected price</p>
                    <p className="mt-1 font-semibold">
                      {currency.format(listing.pricePerUnitRupees)} / {listing.unit}
                    </p>
                  </div>
                </div>
                {listing.location?.district && (
                  <p className="mt-4 flex items-center gap-1.5 text-xs text-[#728075]">
                    <MapPin size={14} />
                    {listing.location.district}, {listing.location.state}
                  </p>
                )}
                <p className="mt-4 border-t border-[#edf0e8] pt-3 text-[11px] text-[#859087]">
                  Farmer's expected price; final terms are agreed directly.
                </p>
                <Link
                  className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#34784e]"
                  to={`/crops/${listing._id}`}
                >
                  View listing <ArrowRight size={15} />
                </Link>
              </article>
            ))}
          </div>
          {meta.pages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Crop listing pages">
              <button
                className="button-secondary"
                onClick={() => changePage(page - 1)}
                disabled={page <= 1 || status === 'loading'}
              >
                <ChevronLeft size={16} />
                Previous
              </button>
              <span className="text-sm text-[#657568]">
                Page {page} of {meta.pages}
              </span>
              <button
                className="button-secondary"
                onClick={() => changePage(page + 1)}
                disabled={page >= meta.pages || status === 'loading'}
              >
                Next
                <ChevronRight size={16} />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
