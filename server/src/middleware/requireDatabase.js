import mongoose from 'mongoose'
import { sendError } from '../utils/response.js'

export function requireDatabase(_request, response, next) {
  if (mongoose.connection.readyState !== 1) {
    return sendError(
      response,
      503,
      'The marketplace is temporarily unavailable while the database reconnects',
    )
  }
  return next()
}
