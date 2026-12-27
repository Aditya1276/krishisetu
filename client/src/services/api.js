import axios from 'axios'

const apiOrigin = import.meta.env.VITE_API_ORIGIN?.replace(/\/+$/, '') || ''
export const apiConfigured = Boolean(apiOrigin || import.meta.env.DEV)

export const api = axios.create({
  baseURL: apiOrigin ? `${apiOrigin}/api/v1` : '/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

export function imageUrl(imagePath) {
  return imagePath.startsWith('http') ? imagePath : `${apiOrigin}${imagePath}`
}

let accessToken = null
let refreshing = null

export function setAccessToken(token) {
  accessToken = token
}

export function refreshSession() {
  refreshing ||= api
    .post('/auth/refresh')
    .then(({ data }) => {
      setAccessToken(data.data.accessToken)
      return data.data
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  if (config.url?.startsWith('/auth/refresh')) config.headers['X-Refresh-Request'] = '1'
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retried ||
      originalRequest.url?.startsWith('/auth/')
    ) {
      return Promise.reject(error)
    }
    originalRequest._retried = true
    try {
      const session = await refreshSession()
      originalRequest.headers.Authorization = `Bearer ${session.accessToken}`
      return api(originalRequest)
    } catch (refreshError) {
      setAccessToken(null)
      return Promise.reject(refreshError)
    }
  },
)
