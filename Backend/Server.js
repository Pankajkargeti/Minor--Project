import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createApi } from './api.js'
import { loadCatalog } from './catalog.js'
import { openDatabase } from './database.js'
import { createLibrary } from './library.js'

if (existsSync('.env')) process.loadEnvFile()
const app = express()
const server = createServer(app)
const port = Number(process.env.PORT || 3050)
const frontend = fileURLToPath(new URL('../frontend/', import.meta.url))
const dev = process.argv.includes('--dev')
if (!dev && !existsSync(frontend + 'dist/index.html')) {
  throw new Error('Run npm run build before npm start')
}

const movies = loadCatalog()
const database = await openDatabase({ uri: process.env.MONGODB_URI, port: Number(process.env.MONGO_PORT || 57570) })
app.use('/api/library', createLibrary(database.library, movies, database.rooms, database.db))
app.use('/api', createApi(movies, process.env.RECOMMENDER_URL))

let vite
async function shutdown() {
  await vite?.close()
  await new Promise(resolve => server.close(resolve))
  await database.close()
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
server.once('error', async error => {
  await shutdown()
  throw error
})

if (dev) {
  const { createServer: createViteServer } = await import('vite')
  vite = await createViteServer({
    root: frontend,
    server: {
      middlewareMode: true,
      hmr: { server },
      // Keep the database directory outside Vite's file server.
      fs: { allow: [frontend, fileURLToPath(new URL('../node_modules/', import.meta.url))] },
    },
  })
  app.use(vite.middlewares)
} else {
  app.use(express.static(frontend + 'dist'))
  app.get('/movie/:id', (req, res) => res.sendFile(frontend + 'dist/index.html'))
}

server.listen(port, '127.0.0.1', () => {
  console.log('Movie Tracker running at http://127.0.0.1:' + port)
})
