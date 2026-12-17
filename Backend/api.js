import express from 'express'
import { createCinemeta, imdbPattern } from './cinemeta.js'
import picks from './picks.json' with { type: 'json' }

export function createApi(movies, recommenderUrl, live = createCinemeta()) {
  const api = express.Router()
  const byId = new Map(movies.map((movie) => [movie.id, movie]))
  const catalog = movies.map(({ release_date, overview, tagline, ...movie }) => ({
    ...movie,
    year: release_date?.slice(0, 4) ?? null,
  }))
  const local = new Map(catalog.filter((m) => m.imdbId).map((m) => [m.imdbId, m]))
  // Keep existing numeric library keys even for films returned by live search.
  function identify(movie) {
    const match = local.get(movie.imdbId)
    if (match && !movie.genres.length && !movie.overview) return { ...match }
    return { ...movie, id: match?.id ?? movie.imdbId }
  }
  const selected = picks.map(identify)

  api.get('/movies', (req, res) => res.json(catalog))
  api.get('/picks', (req, res) => res.json(selected))

  api.get(['/trending', '/search'], async (req, res) => {
    const search = req.path === '/search'
    const query = typeof req.query.q === 'string' && req.query.q.trim()
    if (search && (!query || query.length > 120)) {
      return res.status(400).json({ error: 'Enter a title up to 120 characters' })
    }
    try {
      const results = await (search ? live.search(query) : live.trending())
      res.json(results.map(identify))
    } catch {
      res.status(502).json({ error: 'Live catalog unavailable' })
    }
  })

  api.get('/films/:id', async (req, res) => {
    const { id } = req.params
    const original = byId.get(Number(id))
    const imdbId = original?.imdbId ?? (imdbPattern.test(id) ? id : null)
    const pick = selected.find((m) => m.imdbId === imdbId)
    const fallback = pick ?? (original && {
      ...original,
      year: original.release_date?.slice(0, 4),
    })
    if (imdbId) {
      try {
        const film = await live.details(imdbId)
        if (film) {
          const result = identify(film)
          if (fallback && (!result.overview || result.overview.endsWith('...'))) {
            result.overview = fallback.overview
          }
          return res.json(result)
        }
      } catch {
        if (!fallback) return res.status(502).json({ error: 'Live details unavailable' })
      }
    }
    if (fallback) return res.json(fallback)
    res.status(404).json({ error: 'Movie not found' })
  })

  // Keep the original title-based recommendation endpoint independent of tracking.
  api.get('/movies/:movieName', async (req, res) => {
    const movie = movies.find((item) => item.title === req.params.movieName)
    if (!movie) return res.status(404).json({ error: 'Movie not found' })
    if (!recommenderUrl) {
      return res.status(503).json({ error: 'Recommendations are disabled' })
    }

    try {
      const url = new URL('/api/recommended/' + movie.id + '/', recommenderUrl)
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
      if (response.status === 404) {
        return res.status(404).json({ error: 'Recommendations not found' })
      }
      if (!response.ok) throw new Error('Recommendation request failed')
      const { recommended_movies } = await response.json()
      res.json(recommended_movies.map((id) => byId.get(id)).filter(Boolean))
    } catch {
      res.status(502).json({ error: 'Recommendation service unavailable' })
    }
  })

  api.use((req, res) => res.status(404).json({ error: 'Unknown endpoint' }))
  return api
}
