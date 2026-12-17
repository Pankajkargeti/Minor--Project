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
  assert.equal(catalog.find((m) => m.id === 19995).language, 'en')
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

test('search, trending and spotlight use the same IDs as existing library entries', async (t) => {
  const interstellar = { imdbId: 'tt0816692', title: 'Interstellar', genres: [] }
  const live = {
    search: async (q) => q === 'Interstellar' ? [interstellar] : [],
    trending: async () => [interstellar],
    details: async () => ({ ...interstellar, overview: 'Live synopsis' }),
  }
  const url = await listen(t, express().use('/api', createApi(movies, null, live)))
  for (const path of ['search?q=Interstellar', 'trending', 'picks']) {
    const result = await (await fetch(url + '/api/' + path)).json()
    assert.equal(result.find((m) => m.imdbId === 'tt0816692').id, 157336)
  }
  const film = await (await fetch(url + '/api/films/157336')).json()
  assert.equal(film.overview, 'Live synopsis')
  assert.equal(film.id, 157336)
  assert.equal((await fetch(url + '/api/search?q=')).status, 400)
  assert.equal((await fetch(url + '/api/films/not-an-id')).status, 404)
})

test('the catalog and spotlight still have details if the live service fails', async (t) => {
  const offline = async () => { throw new Error('offline') }
  const api = createApi(movies, null, { details: offline, trending: offline })
  const url = await listen(t, express().use('/api', api))
  for (const id of ['19995', 'tt15239678']) {
    const result = await (await fetch(url + '/api/films/' + id)).json()
    assert.ok(result.overview && result.year && result.title)
  }
  assert.equal((await fetch(url + '/api/trending')).status, 502)
  assert.equal((await fetch(url + '/api/films/tt99999999')).status, 502)
})

test('movie pages link to six related films and keep their library IDs without a live service', async (t) => {
  let calls = 0
  const api = createApi(movies, null, { details: async () => { calls++ } })
  const url = await listen(t, express().use('/api', api))
  const details = async id => (await fetch(url + '/api/films/' + id + '?local=1')).json()
  const dune = await details('tt15239678')
  assert.equal(dune.language, 'en')
  assert.equal(dune.similar.length, 6)
  assert.equal(new Set(dune.similar.map(m => m.id)).size, 6)
  assert.ok(dune.similar.every(m => m.id !== dune.id && !m.keywords && !m.similar))
  assert.ok(dune.similar.some(m => m.imdbId === 'tt1160419'))
  const interstellar = await details('tt0816692')
  assert.equal(interstellar.id, 157336)
  assert.ok(interstellar.similar.every(m => m.id !== 157336))
  const martian = await details('286217')
  assert.equal(martian.director[0], 'Ridley Scott')
  assert.ok(martian.cast.includes('Matt Damon'))
  assert.equal(martian.release_date, '2015-09-30')
  assert.equal(calls, 0)
})

test('a live score never inherits a different audience’s vote count', async (t) => {
  const film = { id: 1, title: 'Test', imdbId: 'tt9999999999', genres: ['Drama'], votes: 37, rating: 6.7 }
  const live = { details: async imdbId => ({ imdbId, title: 'Test', genres: ['Drama'], rating: 8 }) }
  const url = await listen(t, express().use('/api', createApi([film], null, live)))
  const local = await (await fetch(url + '/api/films/1')).json()
  assert.deepEqual([local.ratingSource, local.rating, local.votes], ['TMDB', 6.7, 37])
  const remote = await (await fetch(url + '/api/films/tt9999999998')).json()
  assert.deepEqual([remote.ratingSource, remote.rating, remote.votes], ['IMDb', 8, null])
})
