import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { api, imageUrl } from '../services/api'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

const propertyTypes = [
  { value: 'shop', label: 'Shop' },
  { value: 'godown', label: 'Godown' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'storage_room', label: 'Storage room' },
]

function emptyProperty() {
  return {
    name: '',
    propertyType: 'godown',
    description: '',
    areaSqFt: '',
    capacityKg: '',
    monthlyRentRupees: '',
    location: { village: '', taluka: '', district: '', state: 'Maharashtra', pincode: '', address: '' },
  }
}

function monthLabel(value) {
  return new Date(value).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function propertyPayload(form) {
  return {
    ...form,
    areaSqFt: form.areaSqFt === '' ? undefined : Number(form.areaSqFt),
    capacityKg: Number(form.capacityKg),
    monthlyRentRupees: Number(form.monthlyRentRupees),
  }
}

export function StorageOwnerDashboard() {
  const user = useSelector((state) => state.auth.user)
  const [properties, setProperties] = useState([])
  const [bookings, setBookings] = useState([])
  const [form, setForm] = useState(emptyProperty)
  const [editingId, setEditingId] = useState('')
  const [selectedImages, setSelectedImages] = useState([])
  const imageInputRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  const loadDashboard = useCallback(async () => {
    try {
      const [propertyResponse, bookingResponse] = await Promise.all([
        api.get('/storage/properties/mine'),
        api.get('/storage/bookings'),
      ])
      setProperties(propertyResponse.data.data.properties)
      setBookings(bookingResponse.data.data.bookings)
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not load your storage workspace.')
      setIsError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  function updateField(event) {
    const { name, value } = event.target
    if (name.startsWith('location.')) {
      const locationField = name.slice('location.'.length)
      setForm((current) => ({
        ...current,
        location: { ...current.location, [locationField]: value },
      }))
      return
    }
    setForm((current) => ({ ...current, [name]: value }))
  }

  function startEditing(property) {
    setEditingId(property._id)
    setSelectedImages([])
    if (imageInputRef.current) imageInputRef.current.value = ''
    setForm({
      name: property.name,
      propertyType: property.propertyType,
      description: property.description || '',
      areaSqFt: property.areaSqFt || '',
      capacityKg: property.capacityKg,
      monthlyRentRupees: property.monthlyRentPaise / 100,
      location: {
        village: property.location?.village || '',
        taluka: property.location?.taluka || '',
        district: property.location?.district || '',
        state: property.location?.state || 'Maharashtra',
        pincode: property.location?.pincode || '',
        address: property.location?.address || '',
      },
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function uploadPropertyImages(propertyId) {
    if (selectedImages.length === 0) return
    const body = new FormData()
    selectedImages.forEach((image) => body.append('images', image))
    await api.post(`/storage/properties/${propertyId}/images`, body)
  }

  async function saveProperty(event) {
    event.preventDefault()
    const existingImageCount = properties.find((property) => property._id === editingId)?.images?.length || 0
    if (selectedImages.length + existingImageCount > 5) {
      setMessage('A storage property can have at most five images. Remove existing photos or select fewer.')
      setIsError(true)
      return
    }
    setSaving(true)
    setMessage('')
    try {
      const payload = propertyPayload(form)
      const result = editingId
        ? await api.patch(`/storage/properties/${editingId}`, payload)
        : await api.post('/storage/properties', payload)
      const propertyId = editingId || result.data.data.property._id
      await uploadPropertyImages(propertyId)
      setForm(emptyProperty())
      setEditingId('')
      setSelectedImages([])
      if (imageInputRef.current) imageInputRef.current.value = ''
      await loadDashboard()
      setMessage(editingId ? 'Storage property updated.' : 'Storage property listed.')
      setIsError(false)
    } catch (error) {
      setMessage(
        error.response?.data?.errors?.join('. ') ||
          error.response?.data?.message ||
          'Could not save this storage property.',
      )
      setIsError(true)
    } finally {
      setSaving(false)
    }
  }

  async function decideBooking(booking, decision) {
    setSaving(true)
    setMessage('')
    try {
      await api.post(`/storage/bookings/${booking._id}/${decision}`, {})
      await loadDashboard()
      setMessage(decision === 'approve' ? 'Rental request approved.' : 'Rental request rejected.')
      setIsError(false)
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not update this rental request.')
      setIsError(true)
    } finally {
      setSaving(false)
    }
  }

  async function archiveProperty(property) {
    setSaving(true)
    setMessage('')
    try {
      await api.delete(`/storage/properties/${property._id}`)
      await loadDashboard()
      setMessage('Storage property archived. Any pending requests were cancelled.')
      setIsError(false)
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not archive this property.')
      setIsError(true)
    } finally {
      setSaving(false)
    }
  }

  async function removeImage(propertyId, imagePath) {
    const filename = imagePath.split('/').pop()
    try {
      await api.delete(`/storage/properties/${propertyId}/images/${filename}`)
      await loadDashboard()
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not remove this property image.')
      setIsError(true)
    }
  }

  if (user?.role !== 'storage_owner') {
    return (
      <section className="page-shell py-20 text-center">
        <h1 className="text-2xl font-bold">Storage owner tools require a storage-owner account</h1>
        <Link className="button-primary mt-5" to="/storage">
          Browse storage
        </Link>
      </section>
    )
  }

  const pendingBookings = bookings.filter((booking) => booking.status === 'PENDING')
  const existingImageCount = properties.find((property) => property._id === editingId)?.images?.length || 0
  const tooManySelectedImages = selectedImages.length + existingImageCount > 5
  return (
    <section className="page-shell min-h-[600px] py-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Storage owner workspace</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Properties and rental requests</h1>
          <p className="mt-2 text-[#718075]">
            List unused space and approve monthly bookings when dates are available.
          </p>
        </div>
        <Link className="button-secondary" to="/storage">
          Browse storage marketplace
        </Link>
      </div>

      <form className="mt-8 rounded-2xl border border-[#e5e9df] bg-white p-5 sm:p-7" onSubmit={saveProperty}>
        <h2 className="text-xl font-bold">
          {editingId ? 'Edit storage property' : 'List a vacant property'}
        </h2>
        <p className="mt-1 text-sm text-[#718075]">
          Exact address and pincode are shared only with booking participants after approval.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="field-label">
            Listing name
            <input
              className="field-input"
              name="name"
              required
              minLength="2"
              maxLength="120"
              value={form.name}
              onChange={updateField}
            />
          </label>
          <label className="field-label">
            Property type
            <select
              className="field-input"
              name="propertyType"
              value={form.propertyType}
              onChange={updateField}
            >
              {propertyTypes.map((type) => (
                <option value={type.value} key={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Monthly rent (₹)
            <input
              className="field-input"
              type="number"
              name="monthlyRentRupees"
              required
              min="0.01"
              max="100000000"
              step="0.01"
              value={form.monthlyRentRupees}
              onChange={updateField}
            />
          </label>
          <label className="field-label">
            Storage capacity (kg)
            <input
              className="field-input"
              type="number"
              name="capacityKg"
              required
              min="0.01"
              max="1000000000"
              step="0.01"
              value={form.capacityKg}
              onChange={updateField}
            />
          </label>
          <label className="field-label">
            Floor area (sq ft, optional)
            <input
              className="field-input"
              type="number"
              name="areaSqFt"
              min="0.01"
              step="0.01"
              value={form.areaSqFt}
              onChange={updateField}
            />
          </label>
          <label className="field-label">
            District
            <input
              className="field-input"
              name="location.district"
              required
              minLength="2"
              maxLength="100"
              value={form.location.district}
              onChange={updateField}
            />
          </label>
          <label className="field-label">
            Taluka
            <input
              className="field-input"
              name="location.taluka"
              maxLength="100"
              value={form.location.taluka}
              onChange={updateField}
            />
          </label>
          <label className="field-label">
            Village
            <input
              className="field-input"
              name="location.village"
              maxLength="100"
              value={form.location.village}
              onChange={updateField}
            />
          </label>
          <label className="field-label">
            State
            <input
              className="field-input"
              name="location.state"
              required
              minLength="2"
              maxLength="100"
              value={form.location.state}
              onChange={updateField}
            />
          </label>
          <label className="field-label">
            Exact address (private until approval)
            <input
              className="field-input"
              name="location.address"
              maxLength="300"
              value={form.location.address}
              onChange={updateField}
            />
          </label>
          <label className="field-label">
            Pincode (private until approval)
            <input
              className="field-input"
              name="location.pincode"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength="6"
              value={form.location.pincode}
              onChange={updateField}
            />
          </label>
          <label className="field-label sm:col-span-2 lg:col-span-3">
            Description
            <textarea
              className="field-input min-h-24"
              name="description"
              maxLength="2000"
              value={form.description}
              onChange={updateField}
            />
          </label>
          <label className="field-label sm:col-span-2 lg:col-span-3">
            Property photos (JPEG, PNG, or WebP; max 5 MB each, up to five total)
            <input
              ref={imageInputRef}
              className="field-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(event) => setSelectedImages(Array.from(event.target.files || []))}
            />
          </label>
        </div>
        {tooManySelectedImages && (
          <p className="mt-3 text-sm text-[#a3452f]" role="alert">
            Remove existing photos or select fewer to keep no more than five total.
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <button className="button-primary" disabled={saving || tooManySelectedImages}>
            {saving ? 'Saving…' : editingId ? 'Save property' : 'Publish property'}
          </button>
          {editingId && (
            <button
              type="button"
              className="button-secondary"
              onClick={() => {
                setEditingId('')
                setForm(emptyProperty())
                setSelectedImages([])
                if (imageInputRef.current) imageInputRef.current.value = ''
              }}
            >
              Cancel edit
            </button>
          )}
        </div>
      </form>

      {message && (
        <p
          className={`mt-5 rounded-xl px-4 py-3 text-sm ${isError ? 'bg-[#fff0eb] text-[#a3452f]' : 'bg-[#edf5e9] text-[#356344]'}`}
          role={isError ? 'alert' : 'status'}
        >
          {message}
        </p>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-bold">Incoming rental requests ({pendingBookings.length})</h2>
        {loading ? (
          <p className="mt-4 text-sm text-[#718075]">Loading your properties…</p>
        ) : pendingBookings.length === 0 ? (
          <div className="state-card mt-4 text-sm text-[#718075]">No pending rental requests.</div>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {pendingBookings.map((booking) => (
              <article className="rounded-2xl border border-[#e5e9df] bg-white p-5" key={booking._id}>
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="font-bold">{booking.propertyId?.name}</h3>
                    <p className="mt-1 text-sm text-[#718075]">
                      Request from {booking.farmerId?.name || 'Farmer'}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#fff4df] px-3 py-1 text-xs font-bold text-[#8d6124]">
                    PENDING
                  </span>
                </div>
                <p className="mt-4 text-sm text-[#536a58]">
                  {monthLabel(booking.startDate)} · {booking.months} month(s) ·{' '}
                  {Number(booking.requiredCapacityKg).toLocaleString('en-IN')} kg required
                </p>
                <p className="mt-1 text-sm text-[#536a58]">
                  Rent: {currency.format(booking.monthlyRentPaise / 100)} / month · Total:{' '}
                  {currency.format((booking.monthlyRentPaise * booking.months) / 100)}
                </p>
                {booking.message && (
                  <p className="mt-3 rounded-lg bg-[#f7f8f2] p-3 text-sm">{booking.message}</p>
                )}
                <div className="mt-4 flex gap-3">
                  <button
                    className="button-primary"
                    disabled={saving}
                    onClick={() => decideBooking(booking, 'approve')}
                  >
                    Approve
                  </button>
                  <button
                    className="button-secondary"
                    disabled={saving}
                    onClick={() => decideBooking(booking, 'reject')}
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">My properties ({properties.length})</h2>
        {loading ? (
          <p className="mt-4 text-sm text-[#718075]">Loading your properties…</p>
        ) : properties.length === 0 ? (
          <div className="state-card mt-4 text-sm text-[#718075]">
            Your storage properties will appear here after listing.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {properties.map((property) => {
              const futureBookings = bookings.filter(
                (booking) => booking.propertyId?._id === property._id && booking.status === 'APPROVED',
              )
              return (
                <article className="rounded-2xl border border-[#e5e9df] bg-white p-5" key={property._id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold">{property.name}</h3>
                      <p className="mt-1 text-sm text-[#718075]">
                        {property.propertyType.replace('_', ' ')} · {property.location.district} ·{' '}
                        {Number(property.capacityKg).toLocaleString('en-IN')} kg
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="block text-sm font-bold text-[#25583b]">
                        {currency.format(property.monthlyRentPaise / 100)} / month
                      </span>
                      <span className="mt-1 block text-xs font-semibold text-[#718075]">
                        {property.status}
                      </span>
                    </div>
                  </div>
                  {property.images?.length > 0 && (
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      {property.images.map((image) => (
                        <div className="relative" key={image}>
                          <img
                            className="h-24 w-full rounded-lg object-cover"
                            src={imageUrl(image)}
                            alt={`${property.name} property`}
                          />
                          <button
                            className="absolute right-1 top-1 rounded bg-white/90 px-2 py-1 text-xs text-[#8c3e32]"
                            onClick={() => removeImage(property._id, image)}
                            type="button"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <label className="field-label mt-4">
                    Add property photos
                    <input
                      className="field-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={property.status !== 'ACTIVE'}
                      onChange={(event) => {
                        const files = Array.from(event.target.files || [])
                        event.target.value = ''
                        const remaining = 5 - property.images.length
                        if (files.length > remaining) {
                          setMessage(`Only ${remaining} more image(s) can be added to this property.`)
                          setIsError(true)
                        } else if (files.length) {
                          const formData = new FormData()
                          files.forEach((file) => formData.append('images', file))
                          api
                            .post(`/storage/properties/${property._id}/images`, formData)
                            .then(loadDashboard)
                            .catch((error) => {
                              setMessage(error.response?.data?.message || 'Could not upload property images.')
                              setIsError(true)
                            })
                        }
                      }}
                    />
                  </label>
                  {futureBookings.length > 0 && (
                    <div className="mt-4 rounded-xl bg-[#f7f8f2] p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#627466]">
                        Approved bookings
                      </p>
                      {futureBookings.map((booking) => (
                        <p className="mt-2 text-sm text-[#536a58]" key={booking._id}>
                          {monthLabel(booking.startDate)} for {booking.months} month(s)
                        </p>
                      ))}
                    </div>
                  )}
                  <div className="mt-4 flex gap-3">
                    <button
                      className="button-secondary"
                      type="button"
                      disabled={property.status !== 'ACTIVE'}
                      onClick={() => startEditing(property)}
                    >
                      Edit
                    </button>
                    <button
                      className="button-secondary text-[#8c3e32]"
                      type="button"
                      disabled={saving || property.status !== 'ACTIVE'}
                      onClick={() => archiveProperty(property)}
                    >
                      Archive
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">Booking history</h2>
        {bookings.filter((booking) => booking.status !== 'PENDING').length === 0 ? (
          <p className="mt-4 text-sm text-[#718075]">Decided and approved bookings will appear here.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {bookings
              .filter((booking) => booking.status !== 'PENDING')
              .map((booking) => (
                <article className="rounded-xl border border-[#e5e9df] bg-white p-4" key={booking._id}>
                  <div className="flex justify-between gap-3">
                    <h3 className="font-bold">{booking.propertyId?.name}</h3>
                    <span className="text-xs font-bold text-[#57725d]">{booking.status}</span>
                  </div>
                  <p className="mt-2 text-sm text-[#718075]">
                    {booking.farmerId?.name} · {monthLabel(booking.startDate)} · {booking.months} month(s)
                  </p>
                  {booking.ownerResponse && <p className="mt-2 text-sm">{booking.ownerResponse}</p>}
                </article>
              ))}
          </div>
        )}
      </section>
    </section>
  )
}
