import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { api, imageUrl } from '../services/api'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

const propertyTypeLabels = {
  shop: 'Shop',
  godown: 'Godown',
  warehouse: 'Warehouse',
  storage_room: 'Storage room',
}

function currentMonth() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function formatMonth(date) {
  return new Date(date).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function StoragePage() {
  const user = useSelector((state) => state.auth.user)
  const [filters, setFilters] = useState({
    district: '',
    taluka: '',
    propertyType: '',
    minCapacityKg: '',
    minMonthlyRentRupees: '',
    maxMonthlyRentRupees: '',
    startMonth: currentMonth(),
    months: '1',
  })
  const [properties, setProperties] = useState([])
  const [bookings, setBookings] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [bookingPropertyId, setBookingPropertyId] = useState('')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  const loadProperties = useCallback(
    async (searchFilters, pageNumber = 1, clearMessage = true) => {
      setLoading(true)
      if (clearMessage) setMessage('')
      try {
        const params = {
          ...Object.fromEntries(Object.entries(searchFilters).filter(([, value]) => value !== '')),
          page: pageNumber,
        }
        const response = await api.get('/storage/properties', { params })
        setProperties(response.data.data.properties)
        setTotal(response.data.meta.total)
        setPage(pageNumber)
        setPages(response.data.meta.pages)
        if (user?.role === 'farmer') {
          const bookingsResponse = await api.get('/storage/bookings')
          setBookings(bookingsResponse.data.data.bookings)
        }
      } catch (error) {
        setMessage(error.response?.data?.message || 'Could not load storage properties.')
        setIsError(true)
      } finally {
        setLoading(false)
      }
    },
    [user?.role],
  )

  useEffect(() => {
    loadProperties({
      district: '',
      taluka: '',
      propertyType: '',
      minCapacityKg: '',
      minMonthlyRentRupees: '',
      maxMonthlyRentRupees: '',
      startMonth: currentMonth(),
      months: '1',
    })
  }, [loadProperties])

  function updateFilter(event) {
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submitSearch(event) {
    event.preventDefault()
    await loadProperties(filters, 1)
  }

  async function requestBooking(event, property) {
    event.preventDefault()
    if (!user) {
      setMessage('Sign in or create a farmer account to request a storage rental.')
      setIsError(true)
      return
    }
    if (user.role !== 'farmer') {
      setMessage('Storage rental requests are available to farmer accounts.')
      setIsError(true)
      return
    }
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setBookingPropertyId(property._id)
    setMessage('')
    try {
      await api.post(`/storage/properties/${property._id}/bookings`, {
        startMonth: form.get('startMonth'),
        months: Number(form.get('months')),
        requiredCapacityKg: Number(form.get('requiredCapacityKg')),
        message: form.get('message') || undefined,
      })
      formElement.reset()
      await loadProperties(filters, page, false)
      setMessage('Rental request sent. It is not reserved until the owner approves it.')
      setIsError(false)
    } catch (error) {
      setMessage(
        error.response?.data?.errors?.join('. ') ||
          error.response?.data?.message ||
          'Could not send the rental request.',
      )
      setIsError(true)
    } finally {
      setBookingPropertyId('')
    }
  }

  return (
    <section className="page-shell min-h-[600px] py-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Storage marketplace</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Find space for your harvest</h1>
          <p className="mt-2 max-w-2xl leading-7 text-[#718075]">
            Compare monthly rent, capacity, and location. A request is pending until the property owner
            approves it.
          </p>
        </div>
        {user?.role === 'storage_owner' && (
          <Link className="button-secondary" to="/storage/owner">
            Manage my properties
          </Link>
        )}
      </div>

      <form
        className="mt-8 grid gap-4 rounded-2xl border border-[#e5e9df] bg-white p-5 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={submitSearch}
      >
        <label className="field-label">
          District
          <input className="field-input" name="district" value={filters.district} onChange={updateFilter} />
        </label>
        <label className="field-label">
          Taluka
          <input className="field-input" name="taluka" value={filters.taluka} onChange={updateFilter} />
        </label>
        <label className="field-label">
          Storage type
          <select
            className="field-input"
            name="propertyType"
            value={filters.propertyType}
            onChange={updateFilter}
          >
            <option value="">Any type</option>
            {Object.entries(propertyTypeLabels).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Minimum capacity (kg)
          <input
            className="field-input"
            name="minCapacityKg"
            type="number"
            min="0.01"
            step="0.01"
            value={filters.minCapacityKg}
            onChange={updateFilter}
          />
        </label>
        <label className="field-label">
          Minimum monthly rent (₹)
          <input
            className="field-input"
            name="minMonthlyRentRupees"
            type="number"
            min="0"
            step="0.01"
            value={filters.minMonthlyRentRupees}
            onChange={updateFilter}
          />
        </label>
        <label className="field-label">
          Maximum monthly rent (₹)
          <input
            className="field-input"
            name="maxMonthlyRentRupees"
            type="number"
            min="0.01"
            step="0.01"
            value={filters.maxMonthlyRentRupees}
            onChange={updateFilter}
          />
        </label>
        <label className="field-label">
          Start month
          <input
            className="field-input"
            name="startMonth"
            type="month"
            min={currentMonth()}
            required
            value={filters.startMonth}
            onChange={updateFilter}
          />
        </label>
        <label className="field-label">
          Rental duration (months)
          <input
            className="field-input"
            name="months"
            type="number"
            min="1"
            max="36"
            required
            value={filters.months}
            onChange={updateFilter}
          />
        </label>
        <button className="button-primary justify-self-start sm:col-span-2 lg:col-span-4">
          Search available storage
        </button>
      </form>

      {message && (
        <p
          className={`mt-5 rounded-xl px-4 py-3 text-sm ${isError ? 'bg-[#fff0eb] text-[#a3452f]' : 'bg-[#edf5e9] text-[#356344]'}`}
          role={isError ? 'alert' : 'status'}
        >
          {message}
        </p>
      )}

      <div className="mt-9 flex items-end justify-between gap-4">
        <h2 className="text-xl font-bold">Available storage</h2>
        {!loading && <span className="text-sm text-[#718075]">{total} results</span>}
      </div>

      {loading ? (
        <p className="mt-5 text-sm text-[#718075]">Searching storage properties…</p>
      ) : properties.length === 0 ? (
        <div className="state-card mt-5 text-center">
          <h3 className="font-bold">No storage matches these filters</h3>
          <p className="mt-2 text-sm text-[#718075]">
            Try another district, capacity, price, or rental period.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {properties.map((property) => {
            const pendingBooking = bookings.some(
              (booking) => booking.propertyId?._id === property._id && booking.status === 'PENDING',
            )
            return (
              <article
                className="overflow-hidden rounded-2xl border border-[#e5e9df] bg-white"
                key={property._id}
              >
                {property.images?.[0] && (
                  <img
                    className="h-52 w-full object-cover"
                    src={imageUrl(property.images[0])}
                    alt={`${property.name} storage`}
                  />
                )}
                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="eyebrow">{propertyTypeLabels[property.propertyType]}</p>
                      <h3 className="mt-2 text-xl font-bold">{property.name}</h3>
                      <p className="mt-1 text-sm text-[#718075]">
                        {[
                          property.location?.village,
                          property.location?.taluka,
                          property.location?.district,
                          property.location?.state,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    </div>
                    <p className="text-right text-lg font-bold text-[#25583b]">
                      {currency.format(property.monthlyRentRupees)}
                      <span className="block text-xs font-medium text-[#718075]">per month</span>
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#536a58]">
                    <span>Capacity: {Number(property.capacityKg).toLocaleString('en-IN')} kg</span>
                    {property.areaSqFt && (
                      <span>Area: {property.areaSqFt.toLocaleString('en-IN')} sq ft</span>
                    )}
                    <span>Owner: {property.ownerId?.name || 'Storage owner'}</span>
                  </div>
                  {property.description && (
                    <p className="mt-4 text-sm leading-6 text-[#718075]">{property.description}</p>
                  )}
                  {user?.role === 'farmer' ? (
                    <form
                      className="mt-5 grid gap-3 border-t border-[#edf0e9] pt-5 sm:grid-cols-2"
                      onSubmit={(event) => requestBooking(event, property)}
                    >
                      <label className="field-label">
                        Start month
                        <input
                          className="field-input"
                          type="month"
                          name="startMonth"
                          min={currentMonth()}
                          required
                          defaultValue={filters.startMonth}
                        />
                      </label>
                      <label className="field-label">
                        Months
                        <input
                          className="field-input"
                          type="number"
                          name="months"
                          min="1"
                          max="36"
                          required
                          defaultValue={filters.months}
                        />
                      </label>
                      <label className="field-label">
                        Your required capacity (kg)
                        <input
                          className="field-input"
                          type="number"
                          name="requiredCapacityKg"
                          min="0.01"
                          max={property.capacityKg}
                          step="0.01"
                          required
                        />
                      </label>
                      <label className="field-label">
                        Note to owner (optional)
                        <input className="field-input" name="message" maxLength="500" />
                      </label>
                      <div className="sm:col-span-2">
                        <p className="mb-3 text-xs text-[#718075]">
                          Rent is {currency.format(property.monthlyRentRupees)} per month; owner approval is
                          required.
                        </p>
                        <button className="button-primary" disabled={bookingPropertyId === property._id}>
                          {bookingPropertyId === property._id
                            ? 'Sending request…'
                            : pendingBooking
                              ? 'Request another period'
                              : 'Request monthly rental'}
                        </button>
                      </div>
                    </form>
                  ) : user ? (
                    <p className="mt-5 border-t border-[#edf0e9] pt-4 text-sm text-[#718075]">
                      Sign in with a farmer account to request a rental.
                    </p>
                  ) : (
                    <Link className="button-primary mt-5" to="/register?role=farmer">
                      Create a farmer account to request
                    </Link>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
      {!loading && pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4">
          <button
            className="button-secondary"
            type="button"
            disabled={page <= 1}
            onClick={() => loadProperties(filters, page - 1)}
          >
            Previous
          </button>
          <span className="text-sm text-[#718075]">
            Page {page} of {pages}
          </span>
          <button
            className="button-secondary"
            type="button"
            disabled={page >= pages}
            onClick={() => loadProperties(filters, page + 1)}
          >
            Next
          </button>
        </div>
      )}
      {user?.role === 'farmer' && bookings.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold">My rental requests</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {bookings.slice(0, 8).map((booking) => (
              <article className="rounded-xl border border-[#e5e9df] bg-white p-4" key={booking._id}>
                <div className="flex justify-between gap-3">
                  <h3 className="font-bold">{booking.propertyId?.name || 'Storage property'}</h3>
                  <span className="text-xs font-bold text-[#57725d]">{booking.status}</span>
                </div>
                <p className="mt-2 text-sm text-[#718075]">
                  {formatMonth(booking.startDate)} · {booking.months} month(s) ·{' '}
                  {currency.format((booking.monthlyRentPaise * booking.months) / 100)}
                </p>
                {booking.ownerResponse && <p className="mt-2 text-sm">{booking.ownerResponse}</p>}
              </article>
            ))}
          </div>
        </section>
      )}
    </section>
  )
}
