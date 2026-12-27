export function sendSuccess(response, status, message, data = {}, meta = {}) {
  return response.status(status).json({ success: true, message, data, meta })
}

export function sendError(response, status, message, errors = []) {
  return response.status(status).json({ success: false, message, errors })
}
