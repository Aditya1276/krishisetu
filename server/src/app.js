import express from 'express'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { env } from './config/env.js'
import authRoutes from './routes/auth.js'
import cropRoutes from './routes/crops.js'
import healthRoutes from './routes/health.js'
import offerRoutes from './routes/offers.js'
import requirementRoutes from './routes/requirements.js'
import storageRoutes from './routes/storage.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import { cropImageDirectory } from './middleware/cropImages.js'

const app = express()
app.disable('x-powered-by')
app.use(helmet())
app.use(
  cors({
    origin: env.clientOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Refresh-Request'],
  }),
)
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())
app.use(
  '/uploads',
  express.static(cropImageDirectory, {
    index: false,
    maxAge: '1d',
    setHeaders(response) {
      response.setHeader('X-Content-Type-Options', 'nosniff')
    },
  }),
)
app.use(
  '/api',
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }),
)
app.use('/api/v1/health', healthRoutes)
app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/crops', cropRoutes)
app.use('/api/v1/requirements', requirementRoutes)
app.use('/api/v1/offers', offerRoutes)
app.use('/api/v1/storage', storageRoutes)
app.use(notFound)
app.use(errorHandler)

export default app
