import app from './app.js'
import { connectDatabase } from './config/database.js'
import { env } from './config/env.js'

app.listen(env.port, () => {
  console.log(`KrishiSetu API listening on port ${env.port}`)
})

connectDatabase()
  .then(() => console.log('Connected to MongoDB'))
  .catch((error) => console.error(`MongoDB connection failed: ${error.message}`))
