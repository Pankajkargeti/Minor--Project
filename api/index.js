import { prepareCollections } from '../Backend/collections.js'
import express from 'express'
import { MongoClient } from 'mongodb'
import { createApi } from '../Backend/api.js'
import { createLibrary } from '../Backend/library.js'
import movies from '../Backend/catalog.generated.json' with { type: 'json' }

const app = express()
app.set('trust proxy', 1)
app.disable('x-powered-by')

// Reuse the Atlas connection across requests. Catalog routes also work during a database outage.
let library
async function connect() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('Missing MONGODB_URI')
  const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 5000 })
  try {
    const { library, rooms, db } = await prepareCollections(client.db('movie_tracker'))
    return createLibrary(library, movies, rooms, db)
  } catch (error) {
    await client.close()
    throw error
  }
}

app.use('/api/library', async (req, res, next) => {
  library ??= connect().catch(error => {
    library = undefined
    console.error('Could not connect to MongoDB', error.name, error.code)
    return null
  })
  const router = await library
  if (!router) return res.status(503).json({ error: 'Library unavailable.' })
  router(req, res, next)
})
app.use('/api', createApi(movies))
export default app
