import { Router } from 'express'
import mongoose from 'mongoose'

const router = Router()

router.get('/', (_request, response) => {
  const databaseConnected = mongoose.connection.readyState === 1
  return response.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected
      ? 'KrishiSetu API is ready'
      : 'KrishiSetu API is running but database is unavailable',
    data: {
      service: 'krishisetu-api',
      database: databaseConnected ? 'connected' : 'disconnected',
      uptimeSeconds: Math.floor(process.uptime()),
    },
    meta: {},
  })
})

export default router
