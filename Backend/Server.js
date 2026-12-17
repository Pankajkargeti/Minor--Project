import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createApi } from './api.js'
import { loadCatalog } from './catalog.js'

const app = express()
const server = createServer(app)
const port = Number(process.env.PORT || 3050)
const frontend = fileURLToPath(new URL('../frontend/', import.meta.url))

app.use('/api', createApi(loadCatalog(), process.env.RECOMMENDER_URL))

if (process.argv.includes('--dev')) {
  const { createServer: createViteServer } = await import('vite')
  const vite = await createViteServer({
    root: frontend,
    server: { middlewareMode: true, hmr: { server } },
  })
  app.use(vite.middlewares)
} else {
  if (!existsSync(frontend + 'dist/index.html')) {
    throw new Error('Run npm run build before npm start')
  }
  app.use(express.static(frontend + 'dist'))
}

server.listen(port, '127.0.0.1', () => {
  console.log('Movie Tracker running at http://127.0.0.1:' + port)
})
