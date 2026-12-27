import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import mongoose from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import request from 'supertest'

let app
let User
let CropListing
let BuyerRequirement
let CropOffer
let StorageProperty
let StorageBooking
let RefreshSession
let imageDirectory
let mongoServer

process.env.NODE_ENV = 'test'
process.env.JWT_ACCESS_SECRET = 'integration-access-secret-with-more-than-32-characters'
process.env.JWT_REFRESH_SECRET = 'integration-refresh-secret-with-more-than-32-characters'

before(async () => {
  mongoServer = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  process.env.MONGODB_URI = mongoServer.getUri()
  imageDirectory = await mkdtemp(join(tmpdir(), 'krishisetu-test-uploads-'))
  process.env.CROP_IMAGE_DIRECTORY = imageDirectory
  ;({ default: app } = await import('../src/app.js'))
  ;({ default: User } = await import('../src/models/User.js'))
  ;({ default: CropListing } = await import('../src/models/CropListing.js'))
  ;({ default: BuyerRequirement } = await import('../src/models/BuyerRequirement.js'))
  ;({ default: CropOffer } = await import('../src/models/CropOffer.js'))
  ;({ default: StorageProperty } = await import('../src/models/StorageProperty.js'))
  ;({ default: StorageBooking } = await import('../src/models/StorageBooking.js'))
  ;({ default: RefreshSession } = await import('../src/models/RefreshSession.js'))
  ;({ cropImageDirectory: imageDirectory } = await import('../src/middleware/cropImages.js'))

  await mongoose.connect(mongoServer.getUri())
  await Promise.all([
    User.init(),
    CropListing.init(),
    BuyerRequirement.init(),
    CropOffer.init(),
    StorageProperty.init(),
    StorageBooking.init(),
    RefreshSession.init(),
  ])
})

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    CropListing.deleteMany({}),
    BuyerRequirement.deleteMany({}),
    CropOffer.deleteMany({}),
    StorageProperty.deleteMany({}),
    StorageBooking.deleteMany({}),
    RefreshSession.deleteMany({}),
  ])
  await rm(imageDirectory, { recursive: true, force: true })
  await mkdir(imageDirectory, { recursive: true })
})

after(async () => {
  if (imageDirectory) await rm(imageDirectory, { recursive: true, force: true })
  await mongoose.disconnect()
  await mongoServer?.stop()
})

async function registerUser(role = 'farmer', email = `${role}@example.test`) {
  const response = await request(app).post('/api/v1/auth/register').send({
    name: 'Test User',
    email,
    password: 'safe-password-123',
    role,
    preferredLanguage: 'mr',
  })
  return { response, accessToken: response.body.data?.accessToken }
}

function cropPayload(overrides = {}) {
  return {
    crop: 'Soybean',
    variety: 'JS-335',
    quantity: 4,
    unit: 'quintal',
    pricePerUnitRupees: 3500,
    harvestDate: '2026-12-01',
    qualityGrade: 'FAQ',
    moisturePercent: 10,
    description: 'Dry, cleaned soybean',
    location: {
      village: 'Sample Village',
      taluka: 'Sample Taluka',
      district: 'Amravati',
      state: 'Maharashtra',
      pincode: '',
      coordinates: [77.75, 20.93],
    },
    ...overrides,
  }
}

function requirementPayload(overrides = {}) {
  return {
    crop: 'Soybean',
    quantity: 3,
    unit: 'quintal',
    minQuantityPerFarmer: 0.5,
    maxQuantityPerFarmer: 2,
    pricePerQuintalRupees: 3600,
    qualityGrade: 'FAQ',
    maxMoisturePercent: 12,
    pickupDelivery: 'pickup',
    paymentTerms: 'Bank transfer after inspection',
    location: { district: 'Amravati', state: 'Maharashtra' },
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  }
}

function storagePropertyPayload(overrides = {}) {
  return {
    name: 'Village Harvest Godown',
    propertyType: 'godown',
    description: 'Dry, ventilated storage space',
    areaSqFt: 1200,
    capacityKg: 10000,
    monthlyRentRupees: 5000,
    location: {
      village: 'Sample Village',
      taluka: 'Sample Taluka',
      district: 'Amravati',
      state: 'Maharashtra',
      pincode: '444601',
      address: '12 Market Road',
    },
    ...overrides,
  }
}

function monthOffset(offset) {
  const date = new Date()
  date.setMonth(date.getMonth() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

test('registration, role assignment, login, refresh rotation, and logout work', async () => {
  const agent = request.agent(app)
  const registration = await agent.post('/api/v1/auth/register').send({
    name: 'Farmer Test',
    email: 'farmer@example.test',
    password: 'safe-password-123',
    role: 'farmer',
    preferredLanguage: 'mr',
  })

  assert.equal(registration.status, 201)
  assert.equal(registration.body.data.user.role, 'farmer')
  assert.equal(registration.body.data.user.preferredLanguage, 'mr')
  assert.equal(registration.body.data.user.passwordHash, undefined)
  assert.match(registration.headers['set-cookie'][0], /HttpOnly/i)
  assert.match(registration.headers['set-cookie'][0], /SameSite=Strict/i)

  const user = await User.findById(registration.body.data.user.id).select('+passwordHash')
  assert.notEqual(user.passwordHash, 'safe-password-123')

  const duplicate = await request(app).post('/api/v1/auth/register').send({
    name: 'Another Farmer',
    email: 'farmer@example.test',
    password: 'safe-password-123',
    role: 'farmer',
  })
  assert.equal(duplicate.status, 409)

  const invalidLogin = await request(app).post('/api/v1/auth/login').send({
    email: 'farmer@example.test',
    password: 'incorrect-password',
  })
  assert.equal(invalidLogin.status, 401)

  const login = await agent.post('/api/v1/auth/login').send({
    email: 'farmer@example.test',
    password: 'safe-password-123',
  })
  assert.equal(login.status, 200)
  assert.equal(login.body.data.user.role, 'farmer')

  const originalCookie = login.headers['set-cookie'][0].split(';')[0]
  const refresh = await agent.post('/api/v1/auth/refresh').set('X-Refresh-Request', '1')
  assert.equal(refresh.status, 200)
  const rotatedCookie = refresh.headers['set-cookie'][0].split(';')[0]
  assert.notEqual(rotatedCookie, originalCookie)

  const reusedRefreshToken = await request(app)
    .post('/api/v1/auth/refresh')
    .set('X-Refresh-Request', '1')
    .set('Cookie', originalCookie)
  assert.equal(reusedRefreshToken.status, 401)

  const logout = await agent.post('/api/v1/auth/logout')
  assert.equal(logout.status, 200)
  const loggedOutRefresh = await request(app)
    .post('/api/v1/auth/refresh')
    .set('X-Refresh-Request', '1')
    .set('Cookie', rotatedCookie)
  assert.equal(loggedOutRefresh.status, 401)
  const currentUser = await agent
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${login.body.data.accessToken}`)
  assert.equal(currentUser.status, 200)
})

test('public registration accepts marketplace roles but rejects administrator self-registration', async () => {
  for (const role of ['farmer', 'buyer', 'storage_owner']) {
    const { response } = await registerUser(role)
    assert.equal(response.status, 201)
    assert.equal(response.body.data.user.role, role)
  }

  const adminRegistration = await request(app).post('/api/v1/auth/register').send({
    name: 'Untrusted Admin',
    email: 'admin@example.test',
    password: 'safe-password-123',
    role: 'admin',
  })
  assert.equal(adminRegistration.status, 400)
})

test('farmers can create, view, filter, edit, and archive only their own crop listings', async () => {
  const farmer = await registerUser('farmer', 'owner@example.test')
  const otherFarmer = await registerUser('farmer', 'other@example.test')
  const buyer = await registerUser('buyer', 'buyer@example.test')

  const created = await request(app)
    .post('/api/v1/crops')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(cropPayload())
  assert.equal(created.status, 201)
  const listingId = created.body.data.listing._id
  assert.equal(created.body.data.listing.quantityKg, 400)
  assert.equal(created.body.data.listing.pricePerQuintalPaise, 350000)

  const detail = await request(app).get(`/api/v1/crops/${listingId}`)
  assert.equal(detail.status, 200)
  assert.equal(detail.body.data.listing.farmerId.name, 'Test User')
  assert.equal(detail.body.data.listing.farmerId.email, undefined)
  assert.equal(detail.body.data.listing.location.coordinates, undefined)

  const filtered = await request(app).get('/api/v1/crops').query({
    crop: 'soy',
    district: 'Amravati',
    minPricePerQuintal: 3000,
    maxPricePerQuintal: 4000,
    minQuantityKg: 300,
  })
  assert.equal(filtered.status, 200)
  assert.equal(filtered.body.data.listings.length, 1)
  assert.equal(filtered.body.meta.total, 1)

  const invalidRange = await request(app)
    .get('/api/v1/crops')
    .query({ minPricePerQuintal: 5000, maxPricePerQuintal: 4000 })
  assert.equal(invalidRange.status, 400)

  const otherOwnerEdit = await request(app)
    .patch(`/api/v1/crops/${listingId}`)
    .set('Authorization', `Bearer ${otherFarmer.accessToken}`)
    .send(cropPayload({ crop: 'Wheat' }))
  assert.equal(otherOwnerEdit.status, 404)

  const buyerEdit = await request(app)
    .patch(`/api/v1/crops/${listingId}`)
    .set('Authorization', `Bearer ${buyer.accessToken}`)
    .send(cropPayload({ crop: 'Wheat' }))
  assert.equal(buyerEdit.status, 403)

  const edited = await request(app)
    .patch(`/api/v1/crops/${listingId}`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(cropPayload({ crop: 'Wheat', quantity: 2, unit: 'tonne' }))
  assert.equal(edited.status, 200)
  assert.equal(edited.body.data.listing.crop, 'Wheat')
  assert.equal(edited.body.data.listing.quantityKg, 2000)

  const archived = await request(app)
    .delete(`/api/v1/crops/${listingId}`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
  assert.equal(archived.status, 200)

  const unavailable = await request(app).get(`/api/v1/crops/${listingId}`)
  assert.equal(unavailable.status, 404)
  const mine = await request(app)
    .get('/api/v1/crops/my-listings')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
  assert.equal(mine.body.data.listings[0].status, 'CANCELLED')
})

test('crop image upload validates file contents and lets the owner view and remove images', async () => {
  const farmer = await registerUser('farmer', 'photos@example.test')
  const created = await request(app)
    .post('/api/v1/crops')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(cropPayload())
  const listingId = created.body.data.listing._id
  const validPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j8n8AAAAASUVORK5CYII=',
    'base64',
  )

  const invalidUpload = await request(app)
    .post(`/api/v1/crops/${listingId}/images`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .attach('images', Buffer.from('not an image'), {
      filename: 'spoofed.png',
      contentType: 'image/png',
    })
  assert.equal(invalidUpload.status, 415)

  const upload = await request(app)
    .post(`/api/v1/crops/${listingId}/images`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .attach('images', validPng, { filename: 'harvest.png', contentType: 'image/png' })
  assert.equal(upload.status, 201)
  const imageUrl = upload.body.data.listing.images[0]
  assert.match(imageUrl, /^\/uploads\/[\da-f-]{36}\.png$/)

  const storedImage = await request(app).get(imageUrl)
  assert.equal(storedImage.status, 200)
  assert.equal(storedImage.headers['content-type'], 'image/png')

  const filename = imageUrl.split('/').pop()
  const removed = await request(app)
    .delete(`/api/v1/crops/${listingId}/images/${filename}`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
  assert.equal(removed.status, 200)
  assert.equal(removed.body.data.listing.images.length, 0)
  assert.equal((await request(app).get(imageUrl)).status, 404)
})

test('buyers can publish requirements and farmers can offer, counter, and partially accept', async () => {
  const buyer = await registerUser('buyer', 'market-buyer@example.test')
  const farmer = await registerUser('farmer', 'market-farmer@example.test')
  const crop = await request(app)
    .post('/api/v1/crops')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(cropPayload())
  const listingId = crop.body.data.listing._id

  const firstRequirement = await request(app)
    .post('/api/v1/requirements')
    .set('Authorization', `Bearer ${buyer.accessToken}`)
    .send(requirementPayload())
  assert.equal(firstRequirement.status, 201)
  const requirementId = firstRequirement.body.data.requirement._id
  const secondRequirement = await request(app)
    .post('/api/v1/requirements')
    .set('Authorization', `Bearer ${buyer.accessToken}`)
    .send(requirementPayload({ crop: 'Wheat' }))
  assert.equal(secondRequirement.status, 201)
  const mismatch = await request(app)
    .post(`/api/v1/requirements/${secondRequirement.body.data.requirement._id}/offers`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({ cropListingId: listingId, quantityKg: 100, pricePerQuintalRupees: 3800 })
  assert.equal(mismatch.status, 400)

  const publicRequirements = await request(app)
    .get('/api/v1/requirements')
    .query({ crop: 'soy', district: 'amravati' })
  assert.equal(publicRequirements.status, 200)
  assert.equal(publicRequirements.body.data.requirements.length, 1)
  assert.equal(publicRequirements.body.data.requirements[0].buyerId.email, undefined)

  const requirementOffer = await request(app)
    .post(`/api/v1/requirements/${requirementId}/offers`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({ cropListingId: listingId, quantityKg: 200, pricePerQuintalRupees: 3800 })
  assert.equal(requirementOffer.status, 201)
  const offerId = requirementOffer.body.data.offer._id

  const buyerCounter = await request(app)
    .post(`/api/v1/offers/${offerId}/counter`)
    .set('Authorization', `Bearer ${buyer.accessToken}`)
    .send({ quantityKg: 150, pricePerQuintalRupees: 3700, message: 'Can collect this week' })
  assert.equal(buyerCounter.status, 200)

  const belowMinimum = await request(app)
    .post(`/api/v1/offers/${offerId}/accept`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({ acceptedQuantityKg: 25 })
  assert.equal(belowMinimum.status, 400)
  const farmerAccepts = await request(app)
    .post(`/api/v1/offers/${offerId}/accept`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({ acceptedQuantityKg: 100 })
  assert.equal(farmerAccepts.status, 200)
  assert.equal(farmerAccepts.body.data.offer.acceptedQuantityKg, 100)
  assert.equal(farmerAccepts.body.data.offer.acceptedPricePerQuintalPaise, 370000)
  assert.equal(farmerAccepts.body.data.grossValuePaise, 370000)
  assert.equal(farmerAccepts.body.data.listing.quantityKg, 300)
  assert.equal(farmerAccepts.body.data.listing.quantity, 3)

  const storedRequirement = await BuyerRequirement.findById(requirementId)
  assert.equal(storedRequirement.remainingQuantityKg, 200)
  assert.equal(storedRequirement.fulfilledQuantityKg, 100)
  const farmerOffers = await request(app)
    .get('/api/v1/offers')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
  assert.equal(farmerOffers.body.data.offers.length, 1)
  assert.equal(farmerOffers.body.data.offers[0].termsHistory.length, 2)
})

test('offer acceptance revalidates requirement crop quality and rolls back inventory on mismatch', async () => {
  const buyer = await registerUser('buyer', 'stale-terms-buyer@example.test')
  const farmer = await registerUser('farmer', 'stale-terms-farmer@example.test')
  const crop = await request(app)
    .post('/api/v1/crops')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(cropPayload())
  const listingId = crop.body.data.listing._id
  const requirement = await request(app)
    .post('/api/v1/requirements')
    .set('Authorization', `Bearer ${buyer.accessToken}`)
    .send(requirementPayload())
  const requirementId = requirement.body.data.requirement._id
  const offer = await request(app)
    .post(`/api/v1/requirements/${requirementId}/offers`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({ cropListingId: listingId, quantityKg: 100, pricePerQuintalRupees: 3800 })
  const offerId = offer.body.data.offer._id

  await BuyerRequirement.updateOne({ _id: requirementId }, { $set: { qualityGrade: 'Premium' } })
  const acceptance = await request(app)
    .post(`/api/v1/offers/${offerId}/accept`)
    .set('Authorization', `Bearer ${buyer.accessToken}`)
    .send({})
  assert.equal(acceptance.status, 400)
  assert.match(acceptance.body.message, /grade does not match/)
  assert.equal((await CropListing.findById(listingId)).quantityKg, 400)
  assert.equal((await CropOffer.findById(offerId)).status, 'OPEN')
})

test('buyers can offer directly on crops and farmers can compare and counter offers', async () => {
  const farmer = await registerUser('farmer', 'direct-farmer@example.test')
  const firstBuyer = await registerUser('buyer', 'direct-buyer-one@example.test')
  const secondBuyer = await registerUser('buyer', 'direct-buyer-two@example.test')
  const created = await request(app)
    .post('/api/v1/crops')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(cropPayload({ quantity: 1, unit: 'quintal' }))
  const listingId = created.body.data.listing._id

  const firstOffer = await request(app)
    .post('/api/v1/offers')
    .set('Authorization', `Bearer ${firstBuyer.accessToken}`)
    .send({ cropListingId: listingId, quantityKg: 100, pricePerQuintalRupees: 3500 })
  const secondOffer = await request(app)
    .post('/api/v1/offers')
    .set('Authorization', `Bearer ${secondBuyer.accessToken}`)
    .send({ cropListingId: listingId, quantityKg: 100, pricePerQuintalRupees: 3900 })
  assert.equal(firstOffer.status, 201)
  assert.equal(secondOffer.status, 201)
  const identityChange = await request(app)
    .patch(`/api/v1/crops/${listingId}`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(cropPayload({ crop: 'Wheat' }))
  assert.equal(identityChange.status, 409)

  const farmerOffers = await request(app)
    .get('/api/v1/offers')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
  assert.equal(farmerOffers.body.data.offers.length, 2)
  const sortedOffers = farmerOffers.body.data.offers.sort(
    (left, right) =>
      right.termsHistory.at(-1).pricePerQuintalPaise - left.termsHistory.at(-1).pricePerQuintalPaise,
  )
  assert.equal(sortedOffers[0].buyerId.email, undefined)
  assert.equal(sortedOffers[0].termsHistory.at(-1).pricePerQuintalPaise, 390000)

  const ownOfferResponse = await request(app)
    .post(`/api/v1/offers/${firstOffer.body.data.offer._id}/accept`)
    .set('Authorization', `Bearer ${firstBuyer.accessToken}`)
    .send({})
  assert.equal(ownOfferResponse.status, 409)

  const farmerCounter = await request(app)
    .post(`/api/v1/offers/${firstOffer.body.data.offer._id}/counter`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({ quantityKg: 80, pricePerQuintalRupees: 4000 })
  assert.equal(farmerCounter.status, 200)
  const buyerAccepts = await request(app)
    .post(`/api/v1/offers/${firstOffer.body.data.offer._id}/accept`)
    .set('Authorization', `Bearer ${firstBuyer.accessToken}`)
    .send({})
  assert.equal(buyerAccepts.status, 200)
  assert.equal(buyerAccepts.body.data.offer.acceptedQuantityKg, 80)
  assert.equal(buyerAccepts.body.data.listing.quantityKg, 20)

  const rejected = await request(app)
    .post(`/api/v1/offers/${secondOffer.body.data.offer._id}/reject`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
  assert.equal(rejected.status, 200)
  assert.equal(rejected.body.data.offer.status, 'REJECTED')
})

test('concurrent offer acceptances cannot oversell a crop listing', async () => {
  const farmer = await registerUser('farmer', 'race-farmer@example.test')
  const buyers = [
    await registerUser('buyer', 'race-buyer-one@example.test'),
    await registerUser('buyer', 'race-buyer-two@example.test'),
  ]
  const created = await request(app)
    .post('/api/v1/crops')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(cropPayload({ quantity: 1, unit: 'quintal' }))
  const listingId = created.body.data.listing._id

  const offers = await Promise.all(
    buyers.map((buyer) =>
      request(app)
        .post('/api/v1/offers')
        .set('Authorization', `Bearer ${buyer.accessToken}`)
        .send({ cropListingId: listingId, quantityKg: 100, pricePerQuintalRupees: 3600 }),
    ),
  )
  assert.deepEqual(
    offers.map((response) => response.status),
    [201, 201],
  )

  const acceptances = await Promise.all(
    offers.map((offer) =>
      request(app)
        .post(`/api/v1/offers/${offer.body.data.offer._id}/accept`)
        .set('Authorization', `Bearer ${farmer.accessToken}`)
        .send({}),
    ),
  )
  assert.deepEqual(acceptances.map((response) => response.status).sort(), [200, 409])
  const storedListing = await CropListing.findById(listingId)
  assert.equal(storedListing.quantityKg, 0)
  assert.equal(storedListing.quantity, 0)
  assert.equal(storedListing.status, 'SOLD')
  assert.equal(await CropOffer.countDocuments({ cropListingId: listingId, status: 'ACCEPTED' }), 1)
})

test('buyer requirements enforce role and quantity limits and can be cancelled', async () => {
  const farmer = await registerUser('farmer', 'limits-farmer@example.test')
  const buyer = await registerUser('buyer', 'limits-buyer@example.test')
  const forbidden = await request(app)
    .post('/api/v1/requirements')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(requirementPayload())
  assert.equal(forbidden.status, 403)

  const invalid = await request(app)
    .post('/api/v1/requirements')
    .set('Authorization', `Bearer ${buyer.accessToken}`)
    .send(requirementPayload({ minQuantityPerFarmer: 2.5, maxQuantityPerFarmer: 2 }))
  assert.equal(invalid.status, 400)

  const created = await request(app)
    .post('/api/v1/requirements')
    .set('Authorization', `Bearer ${buyer.accessToken}`)
    .send(requirementPayload())
  const requirementId = created.body.data.requirement._id
  const listing = await request(app)
    .post('/api/v1/crops')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(cropPayload())
  const offer = await request(app)
    .post(`/api/v1/requirements/${requirementId}/offers`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({
      cropListingId: listing.body.data.listing._id,
      quantityKg: 100,
      pricePerQuintalRupees: 3600,
    })
  assert.equal(offer.status, 201)
  const closed = await request(app)
    .post(`/api/v1/requirements/${requirementId}/close`)
    .set('Authorization', `Bearer ${buyer.accessToken}`)
  assert.equal(closed.status, 200)
  assert.equal((await CropOffer.findById(offer.body.data.offer._id)).status, 'EXPIRED')
  const publicSearch = await request(app).get('/api/v1/requirements')
  assert.equal(publicSearch.body.data.requirements.length, 0)
})

test('storage owners can list properties, farmers can search and request rentals, and approval tracks availability', async () => {
  const owner = await registerUser('storage_owner', 'storage-owner@example.test')
  const farmer = await registerUser('farmer', 'storage-farmer@example.test')
  const propertyForbidden = await request(app)
    .post('/api/v1/storage/properties')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send(storagePropertyPayload())
  assert.equal(propertyForbidden.status, 403)

  const created = await request(app)
    .post('/api/v1/storage/properties')
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send(storagePropertyPayload())
  assert.equal(created.status, 201)
  const propertyId = created.body.data.property._id

  const uploaded = await request(app)
    .post(`/api/v1/storage/properties/${propertyId}/images`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .attach('images', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'godown.png')
  assert.equal(uploaded.status, 201)

  const publicSearch = await request(app)
    .get('/api/v1/storage/properties')
    .query({
      district: 'amravati',
      minCapacityKg: 9000,
      maxMonthlyRentRupees: 6000,
      startMonth: monthOffset(1),
      months: 1,
    })
  assert.equal(publicSearch.status, 200)
  assert.equal(publicSearch.body.data.properties.length, 1)
  assert.equal(publicSearch.body.data.properties[0].ownerId.email, undefined)
  assert.equal(publicSearch.body.data.properties[0].location.address, undefined)
  assert.equal(publicSearch.body.data.properties[0].location.pincode, undefined)
  assert.equal(publicSearch.body.data.properties[0].images.length, 1)

  const oversizedCapacity = await request(app)
    .post(`/api/v1/storage/properties/${propertyId}/bookings`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({ startMonth: monthOffset(1), months: 1, requiredCapacityKg: 10001 })
  assert.equal(oversizedCapacity.status, 400)
  const booking = await request(app)
    .post(`/api/v1/storage/properties/${propertyId}/bookings`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({
      startMonth: monthOffset(1),
      months: 2,
      requiredCapacityKg: 4000,
      message: 'Soybean harvest storage',
    })
  assert.equal(booking.status, 201)
  assert.equal(booking.body.data.booking.monthlyRentPaise, 500000)
  assert.equal(booking.body.data.booking.status, 'PENDING')

  const ownerBookings = await request(app)
    .get('/api/v1/storage/bookings')
    .set('Authorization', `Bearer ${owner.accessToken}`)
  assert.equal(ownerBookings.body.data.bookings.length, 1)
  assert.equal(ownerBookings.body.data.bookings[0].farmerId.email, undefined)

  const approved = await request(app)
    .post(`/api/v1/storage/bookings/${booking.body.data.booking._id}/approve`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send({})
  assert.equal(approved.status, 200)
  assert.equal(approved.body.data.booking.status, 'APPROVED')

  const farmerBookings = await request(app)
    .get('/api/v1/storage/bookings')
    .set('Authorization', `Bearer ${farmer.accessToken}`)
  assert.equal(farmerBookings.body.data.bookings[0].propertyId.location.address, '12 Market Road')
  assert.equal(farmerBookings.body.data.bookings[0].propertyId.location.pincode, '444601')

  const unavailable = await request(app)
    .get('/api/v1/storage/properties')
    .query({
      startMonth: monthOffset(1),
      months: 1,
    })
  assert.equal(unavailable.body.data.properties.length, 0)
  const otherMonthAvailable = await request(app)
    .get('/api/v1/storage/properties')
    .query({
      startMonth: monthOffset(3),
      months: 1,
    })
  assert.equal(otherMonthAvailable.body.data.properties.length, 1)

  const archiveWithBooking = await request(app)
    .delete(`/api/v1/storage/properties/${propertyId}`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
  assert.equal(archiveWithBooking.status, 409)
})

test('storage booking approval rejects overlapping periods and permits a non-overlapping period', async () => {
  const owner = await registerUser('storage_owner', 'overlap-owner@example.test')
  const farmers = [
    await registerUser('farmer', 'overlap-farmer-one@example.test'),
    await registerUser('farmer', 'overlap-farmer-two@example.test'),
  ]
  const property = await request(app)
    .post('/api/v1/storage/properties')
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send(storagePropertyPayload())
  const propertyId = property.body.data.property._id

  const bookings = await Promise.all(
    farmers.map((farmer) =>
      request(app)
        .post(`/api/v1/storage/properties/${propertyId}/bookings`)
        .set('Authorization', `Bearer ${farmer.accessToken}`)
        .send({ startMonth: monthOffset(1), months: 2, requiredCapacityKg: 2000 }),
    ),
  )
  assert.deepEqual(
    bookings.map((response) => response.status),
    [201, 201],
  )
  const firstApproval = await request(app)
    .post(`/api/v1/storage/bookings/${bookings[0].body.data.booking._id}/approve`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send({})
  const overlappingApproval = await request(app)
    .post(`/api/v1/storage/bookings/${bookings[1].body.data.booking._id}/approve`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send({})
  assert.equal(firstApproval.status, 200)
  assert.equal(overlappingApproval.status, 409)

  const laterBooking = await request(app)
    .post(`/api/v1/storage/properties/${propertyId}/bookings`)
    .set('Authorization', `Bearer ${farmers[1].accessToken}`)
    .send({ startMonth: monthOffset(3), months: 1, requiredCapacityKg: 2000 })
  assert.equal(laterBooking.status, 201)
  const laterApproval = await request(app)
    .post(`/api/v1/storage/bookings/${laterBooking.body.data.booking._id}/approve`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send({})
  assert.equal(laterApproval.status, 200)

  const rejected = await request(app)
    .post(`/api/v1/storage/bookings/${bookings[1].body.data.booking._id}/reject`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send({ response: 'Dates unavailable' })
  assert.equal(rejected.status, 200)
  assert.equal(rejected.body.data.booking.status, 'REJECTED')
})

test('storage approval rechecks changed capacity and archiving cancels pending requests', async () => {
  const owner = await registerUser('storage_owner', 'capacity-owner@example.test')
  const farmer = await registerUser('farmer', 'capacity-farmer@example.test')
  const property = await request(app)
    .post('/api/v1/storage/properties')
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send(storagePropertyPayload())
  const propertyId = property.body.data.property._id
  const booking = await request(app)
    .post(`/api/v1/storage/properties/${propertyId}/bookings`)
    .set('Authorization', `Bearer ${farmer.accessToken}`)
    .send({ startMonth: monthOffset(1), months: 1, requiredCapacityKg: 8000 })
  assert.equal(booking.status, 201)

  const updated = await request(app)
    .patch(`/api/v1/storage/properties/${propertyId}`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send(storagePropertyPayload({ capacityKg: 5000 }))
  assert.equal(updated.status, 200)
  const approval = await request(app)
    .post(`/api/v1/storage/bookings/${booking.body.data.booking._id}/approve`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send({})
  assert.equal(approval.status, 409)
  assert.equal((await StorageBooking.findById(booking.body.data.booking._id)).status, 'PENDING')

  const archived = await request(app)
    .delete(`/api/v1/storage/properties/${propertyId}`)
    .set('Authorization', `Bearer ${owner.accessToken}`)
  assert.equal(archived.status, 200)
  assert.equal((await StorageBooking.findById(booking.body.data.booking._id)).status, 'CANCELLED')
})

test('concurrent approvals cannot reserve overlapping storage rental periods', async () => {
  const owner = await registerUser('storage_owner', 'storage-race-owner@example.test')
  const farmers = [
    await registerUser('farmer', 'storage-race-farmer-one@example.test'),
    await registerUser('farmer', 'storage-race-farmer-two@example.test'),
  ]
  const property = await request(app)
    .post('/api/v1/storage/properties')
    .set('Authorization', `Bearer ${owner.accessToken}`)
    .send(storagePropertyPayload())
  const propertyId = property.body.data.property._id
  const bookings = await Promise.all(
    farmers.map((farmer) =>
      request(app)
        .post(`/api/v1/storage/properties/${propertyId}/bookings`)
        .set('Authorization', `Bearer ${farmer.accessToken}`)
        .send({ startMonth: monthOffset(2), months: 2, requiredCapacityKg: 1500 }),
    ),
  )
  assert.deepEqual(
    bookings.map((response) => response.status),
    [201, 201],
  )

  const approvals = await Promise.all(
    bookings.map((booking) =>
      request(app)
        .post(`/api/v1/storage/bookings/${booking.body.data.booking._id}/approve`)
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({}),
    ),
  )
  assert.deepEqual(approvals.map((response) => response.status).sort(), [200, 409])
  assert.equal(await StorageBooking.countDocuments({ propertyId, status: 'APPROVED' }), 1)
})
