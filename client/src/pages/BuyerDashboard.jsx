import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { api } from '../services/api'
import { OfferCard } from '../components/OfferCard'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

function dateInOneWeek() {
  const date = new Date()
  date.setDate(date.getDate() + 7)
  return date.toISOString().slice(0, 10)
}

function createEmptyRequirement() {
  return {
    crop: '',
    quantity: '',
    unit: 'quintal',
    minQuantityPerFarmer: '',
    maxQuantityPerFarmer: '',
    pricePerQuintalRupees: '',
    qualityGrade: '',
    maxMoisturePercent: '',
    pickupDelivery: 'pickup',
    paymentTerms: '',
    location: { district: '', state: 'Maharashtra' },
    expiresAt: dateInOneWeek(),
  }
}

export function BuyerDashboard() {
  const user = useSelector((state) => state.auth.user)
  const [requirements, setRequirements] = useState([])
  const [offers, setOffers] = useState([])
  const [form, setForm] = useState(createEmptyRequirement)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)

  const loadDashboard = useCallback(async () => {
    try {
      const [requirementResponse, offerResponse] = await Promise.all([
        api.get('/requirements/mine'),
        api.get('/offers'),
      ])
      setRequirements(requirementResponse.data.data.requirements)
      setOffers(offerResponse.data.data.offers)
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not load your buyer marketplace.')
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
    if (name === 'district' || name === 'state') {
      setForm((current) => ({
        ...current,
        location: { ...current.location, [name]: value },
      }))
      return
    }
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function publishRequirement(event) {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    setIsError(false)
    try {
      await api.post('/requirements', {
        ...form,
        quantity: Number(form.quantity),
        minQuantityPerFarmer: Number(form.minQuantityPerFarmer),
        maxQuantityPerFarmer: Number(form.maxQuantityPerFarmer),
        pricePerQuintalRupees: Number(form.pricePerQuintalRupees),
        maxMoisturePercent: form.maxMoisturePercent === '' ? undefined : Number(form.maxMoisturePercent),
        expiresAt: new Date(`${form.expiresAt}T23:59:59`).toISOString(),
      })
      setForm(createEmptyRequirement())
      await loadDashboard()
      setMessage('Buyer requirement published.')
      setIsError(false)
    } catch (error) {
      setMessage(
        error.response?.data?.errors?.join('. ') ||
          error.response?.data?.message ||
          'Could not publish this requirement.',
      )
      setIsError(true)
    } finally {
      setSaving(false)
    }
  }

  async function closeRequirement(requirement) {
    setSaving(true)
    setMessage('')
    setIsError(false)
    try {
      await api.post(`/requirements/${requirement._id}/close`)
      await loadDashboard()
      setMessage('Requirement closed. Any open offers on it have expired.')
      setIsError(false)
    } catch (error) {
      setMessage(error.response?.data?.message || 'Could not close this requirement.')
      setIsError(true)
    } finally {
      setSaving(false)
    }
  }

  if (user?.role !== 'buyer') {
    return (
      <section className="page-shell py-20 text-center">
        <h1 className="text-2xl font-bold">Buyer tools are for buyer accounts</h1>
        <Link className="button-primary mt-5" to="/requirements">
          Browse buyer requirements
        </Link>
      </section>
    )
  }

  return (
    <section className="page-shell min-h-[600px] py-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Buyer workspace</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Purchase requirements and offers</h1>
          <p className="mt-2 text-[#718075]">
            Publish purchase needs, review farmer offers, and agree terms before arranging collection and
            payment.
          </p>
        </div>
        <Link className="button-secondary" to="/crops">
          Browse crop listings
        </Link>
      </div>

      <div className="mt-9 grid gap-8 lg:grid-cols-[1fr_1fr]">
        <form
          className="rounded-2xl border border-[#e5e9df] bg-white p-5 sm:p-7"
          onSubmit={publishRequirement}
        >
          <h2 className="text-xl font-bold">Publish a buyer requirement</h2>
          <p className="mt-1 text-sm text-[#718075]">
            Farmers can respond with offers from matching active crop listings.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="field-label sm:col-span-2">
              <span>Crop</span>
              <input
                className="field-input"
                name="crop"
                minLength="2"
                maxLength="80"
                required
                value={form.crop}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>Total quantity</span>
              <input
                className="field-input"
                name="quantity"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.quantity}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>Quantity unit</span>
              <select className="field-input" name="unit" value={form.unit} onChange={updateField}>
                <option value="kg">kg</option>
                <option value="quintal">quintal</option>
                <option value="tonne">tonne</option>
              </select>
            </label>
            <label className="field-label">
              <span>Minimum per farmer ({form.unit})</span>
              <input
                className="field-input"
                name="minQuantityPerFarmer"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.minQuantityPerFarmer}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>Maximum per farmer ({form.unit})</span>
              <input
                className="field-input"
                name="maxQuantityPerFarmer"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.maxQuantityPerFarmer}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>Target price (₹ / quintal)</span>
              <input
                className="field-input"
                name="pricePerQuintalRupees"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.pricePerQuintalRupees}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>Required grade (optional)</span>
              <input
                className="field-input"
                name="qualityGrade"
                maxLength="50"
                value={form.qualityGrade}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>Maximum moisture % (optional)</span>
              <input
                className="field-input"
                name="maxMoisturePercent"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={form.maxMoisturePercent}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>Pickup or delivery</span>
              <select
                className="field-input"
                name="pickupDelivery"
                value={form.pickupDelivery}
                onChange={updateField}
              >
                <option value="pickup">Buyer pickup</option>
                <option value="delivery">Farmer delivery</option>
                <option value="either">Either</option>
              </select>
            </label>
            <label className="field-label">
              <span>District</span>
              <input
                className="field-input"
                name="district"
                minLength="2"
                maxLength="100"
                required
                value={form.location.district}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>State</span>
              <input
                className="field-input"
                name="state"
                minLength="2"
                maxLength="100"
                required
                value={form.location.state}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>Payment terms</span>
              <input
                className="field-input"
                name="paymentTerms"
                maxLength="300"
                placeholder="For example, payment after inspection"
                value={form.paymentTerms}
                onChange={updateField}
              />
            </label>
            <label className="field-label">
              <span>Requirement expires</span>
              <input
                className="field-input"
                name="expiresAt"
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                required
                value={form.expiresAt}
                onChange={updateField}
              />
            </label>
          </div>
          <button className="button-primary mt-5" disabled={saving}>
            {saving ? 'Publishing…' : 'Publish requirement'}
          </button>
        </form>

        <div>
          <h2 className="text-xl font-bold">Your purchase requirements</h2>
          {loading && <p className="py-8 text-sm text-[#718075]">Loading your requirements…</p>}
          {!loading && requirements.length === 0 && (
            <div className="state-card mt-4 text-sm text-[#718075]">
              You have not published a purchase requirement yet.
            </div>
          )}
          <div className="mt-4 space-y-3">
            {requirements.map((requirement) => (
              <article className="rounded-2xl border border-[#e5e9df] bg-white p-5" key={requirement._id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold">{requirement.crop}</h3>
                    <p className="mt-1 text-sm text-[#718075]">
                      {requirement.remainingQuantityKg.toLocaleString('en-IN')} kg remaining of{' '}
                      {requirement.totalQuantityKg.toLocaleString('en-IN')} kg
                    </p>
                  </div>
                  <span className="rounded-full bg-[#eff5e9] px-3 py-1 text-xs font-bold text-[#497146]">
                    {requirement.status}
                  </span>
                </div>
                <p className="mt-3 text-sm text-[#4f6355]">
                  {currency.format(requirement.pricePerQuintalPaise / 100)} / quintal ·{' '}
                  {requirement.location.district}, {requirement.location.state}
                </p>
                <p className="mt-1 text-xs text-[#718075]">
                  Per farmer: {requirement.minQuantityPerFarmerKg}–{requirement.maxQuantityPerFarmerKg} kg ·{' '}
                  {requirement.pickupDelivery}
                  {requirement.qualityGrade ? ` · Grade ${requirement.qualityGrade}` : ''}
                </p>
                {requirement.status === 'OPEN' && (
                  <button
                    className="button-secondary mt-4 !py-2 text-sm"
                    disabled={saving}
                    onClick={() => closeRequirement(requirement)}
                  >
                    Close requirement
                  </button>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-12">
        <h2 className="text-xl font-bold">Offers to you and your offers</h2>
        {message && (
          <p className={`mt-3 text-sm ${isError ? 'text-[#a64b35]' : 'text-[#34784e]'}`} role="status">
            {message}
          </p>
        )}
        {!loading && offers.length === 0 && (
          <div className="state-card mt-4 text-sm text-[#718075]">
            No crop offers yet. Browse crop listings or publish a requirement for farmers to respond to.
          </div>
        )}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {[...offers]
            .sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt))
            .map((offer) => (
              <OfferCard key={offer._id} offer={offer} userRole="buyer" onChanged={loadDashboard} />
            ))}
        </div>
      </div>
    </section>
  )
}
