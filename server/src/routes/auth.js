import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { rateLimit } from 'express-rate-limit'
import User from '../models/User.js'
import RefreshSession from '../models/RefreshSession.js'
import {
  clearRefreshCookie,
  createAccessToken,
  createRefreshSession,
  hashToken,
  setRefreshCookie,
} from '../utils/authTokens.js'
import { sendError, sendSuccess } from '../utils/response.js'
import { requireAuth } from '../middleware/auth.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { loginSchema, registerSchema } from '../validators/auth.js'

const router = Router()
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    preferredLanguage: user.preferredLanguage,
    district: user.district || '',
  }
}

function validateBody(schema) {
  return (request, response, next) => {
    const parsed = schema.safeParse(request.body)
    if (!parsed.success) {
      return sendError(
        response,
        400,
        'Please correct the highlighted fields',
        parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
      )
    }
    request.validatedBody = parsed.data
    return next()
  }
}

router.post(
  '/register',
  authLimiter,
  validateBody(registerSchema),
  requireDatabase,
  async (request, response, next) => {
    try {
      const { name, email, password, role, preferredLanguage } = request.validatedBody
      const normalizedEmail = email.toLowerCase()
      if (await User.exists({ email: normalizedEmail })) {
        return sendError(response, 409, 'An account with this email already exists')
      }
      const user = await User.create({
        name,
        email: normalizedEmail,
        passwordHash: await bcrypt.hash(password, 12),
        role,
        preferredLanguage,
      })
      const refreshToken = await createRefreshSession(user.id)
      setRefreshCookie(response, refreshToken)
      return sendSuccess(response, 201, 'Account created successfully', {
        user: publicUser(user),
        accessToken: createAccessToken(user),
      })
    } catch (error) {
      return next(error)
    }
  },
)

router.post(
  '/login',
  authLimiter,
  validateBody(loginSchema),
  requireDatabase,
  async (request, response, next) => {
    try {
      const user = await User.findOne({ email: request.validatedBody.email.toLowerCase() }).select(
        '+passwordHash',
      )
      const validPassword = user
        ? await bcrypt.compare(request.validatedBody.password, user.passwordHash)
        : false
      if (!user || !validPassword || user.status !== 'active') {
        return sendError(response, 401, 'Email or password is incorrect')
      }
      const refreshToken = await createRefreshSession(user.id)
      setRefreshCookie(response, refreshToken)
      return sendSuccess(response, 200, 'Signed in successfully', {
        user: publicUser(user),
        accessToken: createAccessToken(user),
      })
    } catch (error) {
      return next(error)
    }
  },
)

router.post('/refresh', requireDatabase, async (request, response, next) => {
  if (request.get('X-Refresh-Request') !== '1') {
    return sendError(response, 403, 'Refresh request header is required')
  }
  const token = request.cookies.ks_refresh
  if (!token) return sendError(response, 401, 'Refresh session is unavailable')

  try {
    const session = await RefreshSession.findOneAndUpdate(
      { tokenHash: hashToken(token), revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { revokedAt: new Date() } },
      { returnDocument: 'after' },
    )
    if (!session) {
      clearRefreshCookie(response)
      return sendError(response, 401, 'Refresh session has expired; sign in again')
    }
    const user = await User.findById(session.userId).select(
      'name email role status preferredLanguage district',
    )
    if (!user || user.status !== 'active') {
      clearRefreshCookie(response)
      return sendError(response, 401, 'Your account is unavailable')
    }
    const nextRefreshToken = await createRefreshSession(user.id)
    setRefreshCookie(response, nextRefreshToken)
    return sendSuccess(response, 200, 'Session refreshed', {
      user: publicUser(user),
      accessToken: createAccessToken(user),
    })
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return sendError(response, 401, 'Refresh session is invalid')
    return next(error)
  }
})

router.post('/logout', requireDatabase, async (request, response, next) => {
  try {
    const token = request.cookies.ks_refresh
    if (token) {
      await RefreshSession.updateOne(
        { tokenHash: hashToken(token), revokedAt: null },
        { $set: { revokedAt: new Date() } },
      )
    }
    clearRefreshCookie(response)
    return sendSuccess(response, 200, 'Signed out successfully')
  } catch (error) {
    return next(error)
  }
})

router.get('/me', requireAuth, requireDatabase, (request, response) => {
  return sendSuccess(response, 200, 'Profile loaded', { user: publicUser(request.user) })
})

export default router
