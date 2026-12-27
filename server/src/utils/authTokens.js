import { createHash, randomBytes } from 'node:crypto'
import jwt from 'jsonwebtoken'
import RefreshSession from '../models/RefreshSession.js'
import { env } from '../config/env.js'

export const hashToken = (token) => createHash('sha256').update(token).digest('hex')

export function createAccessToken(user) {
  return jwt.sign({ role: user.role }, env.accessSecret, {
    subject: user.id,
    issuer: 'krishisetu-api',
    expiresIn: env.accessTokenTtl,
  })
}

export async function createRefreshSession(userId) {
  const token = randomBytes(48).toString('base64url')
  await RefreshSession.create({
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000),
  })
  return token
}

export function setRefreshCookie(response, token) {
  response.cookie('ks_refresh', token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: env.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  })
}

export function clearRefreshCookie(response) {
  response.clearCookie('ks_refresh', {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'strict',
    path: '/api/v1/auth',
  })
}
