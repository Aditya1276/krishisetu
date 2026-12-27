import { env } from '../config/env.js'
import { sendError } from '../utils/response.js'

export function notFound(request, response) {
  return sendError(response, 404, `Route not found: ${request.method} ${request.path}`)
}

export function errorHandler(error, request, response, next) {
  if (response.headersSent) return next(error)
  if (error.statusCode && error.statusCode < 500) {
    return sendError(response, error.statusCode, error.message)
  }

  if (error.name === 'ValidationError') {
    return sendError(
      response,
      400,
      'The submitted data is invalid',
      Object.values(error.errors).map((item) => item.message),
    )
  }
  if (error.code === 11000) {
    return sendError(response, 409, 'A record with that value already exists')
  }

  if (!env.isProduction) console.error(error)
  return sendError(
    response,
    error.statusCode || 500,
    error.statusCode ? error.message : 'An unexpected server error occurred',
  )
}
