import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { env } from '../config/env.js'
import { sendError } from '../utils/response.js'

export async function requireAuth(request, response, next) {
  const authorization = request.get('authorization')
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null

  if (!token) {
    return sendError(response, 401, 'Sign in to continue')
  }

  try {
    const payload = jwt.verify(token, env.accessSecret, { issuer: 'krishisetu-api' })
    const user = await User.findById(payload.sub).select('name email role status preferredLanguage district')

    if (!user || user.status !== 'active') {
      return sendError(response, 401, 'Your account is unavailable')
    }

    request.user = user
    return next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return sendError(response, 401, 'Your session has expired')
    }
    return next(error)
  }
}

export function requireRole(...roles) {
  return function roleGuard(request, response, next) {
    if (!request.user || !roles.includes(request.user.role)) {
      return sendError(response, 403, 'You do not have permission to perform this action')
    }
    return next()
  }
}
