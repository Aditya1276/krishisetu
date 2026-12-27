import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'

process.env.NODE_ENV = 'test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-thirty-two-characters'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-thirty-two-characters'

const { default: app } = await import('../src/app.js')

test('health endpoint reports unavailable database readiness', async () => {
  const response = await request(app).get('/api/v1/health')

  assert.equal(response.status, 503)
  assert.equal(response.body.success, false)
  assert.equal(response.body.data.database, 'disconnected')
})

test('marketplace endpoints fail quickly with a useful response when MongoDB is offline', async () => {
  const response = await request(app).get('/api/v1/crops')

  assert.equal(response.status, 503)
  assert.equal(response.body.success, false)
  assert.match(response.body.message, /database reconnects/)
})

test('private account endpoint rejects requests without an access token', async () => {
  const response = await request(app).get('/api/v1/auth/me')

  assert.equal(response.status, 401)
  assert.equal(response.body.success, false)
  assert.equal(response.body.message, 'Sign in to continue')
})

test('registration reports invalid input without exposing implementation errors', async () => {
  const response = await request(app).post('/api/v1/auth/register').send({
    name: 'A',
    email: 'not-an-email',
    password: 'short',
    role: 'admin',
  })

  assert.equal(response.status, 400)
  assert.equal(response.body.success, false)
  assert.equal(response.body.errors.length > 0, true)
})

test('crop creation requires an authenticated farmer before database access', async () => {
  const response = await request(app).post('/api/v1/crops').send({
    crop: 'Soybean',
    quantity: 5,
    unit: 'quintal',
    pricePerUnitRupees: 4000,
  })

  assert.equal(response.status, 401)
  assert.equal(response.body.message, 'Sign in to continue')
})
