import assert from 'node:assert/strict'
import test from 'node:test'
import { once } from 'node:events'
import express from 'express'
import { createApi } from '../Backend/api.js'
import { loadCatalog } from '../Backend/catalog.js'

async function listen(t, app) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}

const movies = loadCatalog()

test('the bundled catalog is usable without a database or model', async (t) => {
  const url = await listen(t, createApp())
  const response = await fetch(url + '/api/movies')
  assert.equal(response.status, 200)
  const catalog = await response.json()
  assert.ok(catalog.length >= 4803)
  assert.equal(new Set(catalog.map((m) => m.id)).size, catalog.length)
  assert.ok(catalog.every((m) => Number.isInteger(m.id) && m.title && Array.isArray(m.genres)))
  assert.equal(catalog.find((m) => m.id === 19995).year, '2009')
  assert.equal((await fetch(url + '/api/movies/Avatar')).status, 503)
  assert.equal((await fetch(url + '/api/movies/unknown-title-1234')).status, 404)
})

function createApp(url) {
  return express().use('/api', createApi(movies, url))
}

test('the optional recommender preserves model ranking and skips unknown IDs', async (t) => {
  const model = express()
  model.get('/api/recommended/19995/', (req, res) => {
    res.json({ recommended_movies: [285, -1, 27205] })
  })
  const url = await listen(t, createApp(await listen(t, model)))
  const result = await fetch(url + '/api/movies/Avatar')
  assert.equal(result.status, 200)
  assert.deepEqual(
    (await result.json()).map((m) => m.id),
    [285, 27205],
  )
})
