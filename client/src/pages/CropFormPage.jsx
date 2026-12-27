import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Leaf } from 'lucide-react'
import { api, imageUrl } from '../services/api'

const schema = z.object({
  crop: z.string().trim().min(2, 'Choose or enter a crop name'),
  variety: z.string().max(100).optional(),
  quantity: z.coerce.number().positive('Quantity must be greater than zero'),
  unit: z.enum(['kg', 'quintal', 'tonne']),
  pricePerUnitRupees: z.coerce.number().positive('Enter an expected price'),
  qualityGrade: z.string().max(50).optional(),
  moisturePercent: z.union([z.literal(''), z.coerce.number().min(0).max(100)]).optional(),
  harvestDate: z.string().optional(),
  description: z.string().max(2000).optional(),
  village: z.string().max(100).optional(),
  taluka: z.string().max(100).optional(),
  district: z.string().max(100).optional(),
  pincode: z.union([z.literal(''), z.string().regex(/^\d{6}$/, 'Enter a 6-digit pincode')]).optional(),
})

export function CropFormPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const existing = location.state?.listing
  const [error, setError] = useState('')
  const [savedListing, setSavedListing] = useState(null)
  const [currentImages, setCurrentImages] = useState(existing?.images || [])
  const [selectedImages, setSelectedImages] = useState([])
  const listing = savedListing || existing
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: existing
      ? {
          ...existing,
          village: existing.location?.village || '',
          taluka: existing.location?.taluka || '',
          district: existing.location?.district || '',
          pincode: existing.location?.pincode || '',
          harvestDate: existing.harvestDate ? existing.harvestDate.slice(0, 10) : '',
        }
      : { unit: 'quintal' },
  })

  async function submit(values) {
    setError('')
    const { village, taluka, district, pincode, ...crop } = values
    const payload = {
      ...crop,
      harvestDate: crop.harvestDate || undefined,
      moisturePercent: crop.moisturePercent === '' ? undefined : crop.moisturePercent,
      location: { village, taluka, district, state: 'Maharashtra', pincode },
    }
    let saved
    try {
      const { data } = await api.request({
        url: listing ? `/crops/${listing._id}` : '/crops',
        method: listing ? 'PATCH' : 'POST',
        data: payload,
      })
      saved = data.data.listing
      setSavedListing(saved)
    } catch (requestError) {
      const validationErrors = requestError.response?.data?.errors
      setError(
        validationErrors?.join('. ') ||
          requestError.response?.data?.message ||
          'Could not save this listing. Try again.',
      )
      return
    }

    if (selectedImages.length > 0) {
      const formData = new FormData()
      selectedImages.forEach((image) => formData.append('images', image))
      try {
        const { data } = await api.post(`/crops/${saved._id}/images`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        setCurrentImages(data.data.listing.images)
        setSelectedImages([])
      } catch (uploadError) {
        setError(
          `Crop details were saved, but image upload failed: ${
            uploadError.response?.data?.message || 'Please try uploading the selected images again.'
          }`,
        )
        return
      }
    }
    navigate('/farmer')
  }

  function selectImages(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (files.length + currentImages.length > 5) {
      setError('A crop listing can have at most 5 images.')
      return
    }
    if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
      setError('Choose JPEG, PNG, or WebP images only.')
      return
    }
    if (files.some((file) => file.size > 5 * 1024 * 1024)) {
      setError('Each image must be 5 MB or smaller.')
      return
    }
    setError('')
    setSelectedImages(files)
  }

  async function removeImage(imagePath) {
    if (!listing) return
    const filename = imagePath.split('/').pop()
    try {
      const { data } = await api.delete(`/crops/${listing._id}/images/${encodeURIComponent(filename)}`)
      setCurrentImages(data.data.listing.images)
      setSavedListing(data.data.listing)
      setError('')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not remove this image. Try again.')
    }
  }

  return (
    <section className="page-shell max-w-4xl py-12">
      <button
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#5d7162]"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft size={16} />
        Back to dashboard
      </button>
      <div className="rounded-3xl border border-[#e5e9df] bg-white p-6 shadow-sm sm:p-9">
        <div className="flex items-start gap-4">
          <span className="icon-bubble">
            <Leaf size={20} />
          </span>
          <div>
            <p className="eyebrow">{listing ? 'Update your harvest details' : 'Farmer crop listing'}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {listing ? 'Edit listing' : 'List your crop'}
            </h1>
            <p className="mt-2 text-sm leading-6 text-[#728075]">
              Expected prices are your asking terms, not a live market quote. You can update or archive an
              active listing at any time.
            </p>
          </div>
        </div>
        <form className="mt-8 space-y-7" onSubmit={handleSubmit(submit)}>
          <div>
            <h2 className="form-section-title">Crop details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="field-label">
                Crop name
                <input className="field-input" placeholder="e.g. Soybean" {...register('crop')} />
                {errors.crop && <span className="field-error">{errors.crop.message}</span>}
              </label>
              <label className="field-label">
                Variety (optional)
                <input className="field-input" placeholder="Variety if known" {...register('variety')} />
              </label>
              <label className="field-label">
                Available quantity
                <span className="flex gap-2">
                  <input
                    className="field-input min-w-0 flex-1"
                    type="number"
                    min="0.01"
                    step="any"
                    {...register('quantity')}
                  />
                  <select className="field-input w-32" {...register('unit')}>
                    <option value="kg">kg</option>
                    <option value="quintal">quintal</option>
                    <option value="tonne">tonne</option>
                  </select>
                </span>
                {errors.quantity && <span className="field-error">{errors.quantity.message}</span>}
              </label>
              <label className="field-label">
                Expected price per unit (₹)
                <input
                  className="field-input"
                  type="number"
                  min="0.01"
                  step="any"
                  {...register('pricePerUnitRupees')}
                />
                {errors.pricePerUnitRupees && (
                  <span className="field-error">{errors.pricePerUnitRupees.message}</span>
                )}
              </label>
              <label className="field-label">
                Quality grade (optional)
                <input
                  className="field-input"
                  placeholder="e.g. FAQ, grade if known"
                  {...register('qualityGrade')}
                />
              </label>
              <label className="field-label">
                Moisture percentage (optional)
                <input
                  className="field-input"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  placeholder="If known"
                  {...register('moisturePercent')}
                />
                {errors.moisturePercent && (
                  <span className="field-error">{errors.moisturePercent.message}</span>
                )}
              </label>
              <label className="field-label">
                Harvest date (optional)
                <input className="field-input" type="date" {...register('harvestDate')} />
              </label>
              <label className="field-label sm:col-span-2">
                Description (optional)
                <textarea
                  className="field-input min-h-24 resize-y"
                  placeholder="Share details buyers may need to know"
                  {...register('description')}
                />
              </label>
            </div>
          </div>
          <div>
            <h2 className="form-section-title">Crop photos (optional)</h2>
            <p className="mt-1 text-xs text-[#839086]">
              Upload up to 5 JPEG, PNG, or WebP images, maximum 5 MB each.
            </p>
            {currentImages.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {currentImages.map((image) => (
                  <div key={image} className="relative">
                    <img
                      className="aspect-[4/3] w-full rounded-xl object-cover"
                      src={imageUrl(image)}
                      alt="Crop listing"
                    />
                    <button
                      className="absolute right-2 top-2 rounded-lg bg-white/95 px-2 py-1 text-xs font-bold text-[#a64b35] shadow"
                      type="button"
                      onClick={() => removeImage(image)}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
            <label className="field-label mt-4">
              Add images
              <input
                className="field-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={selectImages}
              />
            </label>
            {selectedImages.length > 0 && (
              <p className="mt-2 text-xs text-[#5c7162]">
                Selected: {selectedImages.map((image) => image.name).join(', ')}
              </p>
            )}
          </div>
          <div>
            <h2 className="form-section-title">Approximate location</h2>
            <p className="mt-1 text-xs text-[#839086]">
              Only your district is displayed publicly; exact farm coordinates are not requested.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="field-label">
                Village
                <input className="field-input" {...register('village')} />
              </label>
              <label className="field-label">
                Taluka
                <input className="field-input" {...register('taluka')} />
              </label>
              <label className="field-label">
                District
                <input className="field-input" placeholder="e.g. Amravati" {...register('district')} />
              </label>
              <label className="field-label">
                Pincode
                <input className="field-input" inputMode="numeric" maxLength={6} {...register('pincode')} />
                {errors.pincode && <span className="field-error">{errors.pincode.message}</span>}
              </label>
            </div>
          </div>
          {error && (
            <p className="rounded-xl bg-[#fff0eb] px-4 py-3 text-sm text-[#a3452f]" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-3 border-t border-[#edf0e8] pt-5 sm:flex-row sm:justify-end">
            <button className="button-secondary" type="button" onClick={() => navigate('/farmer')}>
              Cancel
            </button>
            <button className="button-primary justify-center" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : listing ? 'Save changes' : 'Publish listing'}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
