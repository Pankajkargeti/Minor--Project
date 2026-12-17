import express from 'express'
import { createCinemeta, imdbPattern } from './cinemeta.js'
import { imdbRating } from './ratings.js'
import { directorTimeline, similarMovies } from './similar.js'
import picks from './picks.json' with { type: 'json' }

export function createApi(movies, recommenderUrl, live = createCinemeta()) {
  const api = express.Router()
  const byId = new Map(movies.map((movie) => [movie.id, movie]))
  function summary({ id, imdbId, title, year, release_date, genres, language, runtime, rating, votes, ratingSource }) {
    return { id, imdbId, title, year: year || release_date?.slice(0, 4) || null,
      genres, language, runtime, rating, votes, ratingSource: ratingSource ?? 'TMDB' }
  }
  const catalog = movies.map(summary)
  const local = new Map(catalog.filter((m) => m.imdbId).map((m) => [m.imdbId, m]))
  // Keep existing numeric library keys even for films returned by live search.
  function identify(movie) {
    const match = local.get(movie.imdbId)
    if (match && !movie.genres.length && !movie.overview) return { ...match }
    return { language: match?.language, ...movie, id: match?.id ?? movie.imdbId, ratingSource: 'IMDb' }
  }
  // Scores and totals must always come from the same snapshot.
  function audienceFor(imdbId, original) {
    return imdbRating(imdbId) ?? (original?.votes && original.rating
      ? { rating: original.rating, votes: original.votes, ratingSource: 'TMDB' } : null)
  }
  const selected = picks.map(movie => ({
    ...identify(movie), ...audienceFor(movie.imdbId, local.get(movie.imdbId)),
  }))
  const candidates = new Map(movies.map(movie => [movie.id, { ...movie, ...summary(movie) }]))
  for (const pick of selected) {
    candidates.set(pick.id, { ...candidates.get(pick.id), ...pick })
  }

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
    const original = byId.get(/^\d+$/.test(id) ? Number(id) : local.get(id)?.id)
    const imdbId = original?.imdbId ?? (imdbPattern.test(id) ? id : null)
    const fallback = candidates.get(original?.id ?? imdbId)
    let film
    if (imdbId && req.query.local !== '1') {
      try {
        film = await live.details(imdbId)
      } catch {
        if (!fallback) return res.status(502).json({ error: 'Live details unavailable' })
      }
    }
    if (!film && !fallback) return res.status(404).json({ error: 'Movie not found' })

    // Preserve complete local fields when live records are sparse or truncated.
    const movie = { ...fallback, id: original?.id ?? imdbId, imdbId }
    for (const [key, value] of Object.entries(film ?? {})) {
      if (['id', 'imdbId', 'rating', 'votes'].includes(key) || !value) continue
      if (Array.isArray(value) && !value.length) continue
      if (key === 'overview' && movie.overview && value.endsWith('...')) continue
      movie[key] = value
    }
    const audience = audienceFor(imdbId, original)
    movie.rating = audience?.rating ?? film?.rating ?? fallback?.rating ?? null
    movie.votes = audience?.votes ?? null
    movie.ratingSource = audience?.ratingSource ?? 'IMDb'
    const similar = similarMovies({ ...movie, genres: fallback?.genres ?? movie.genres }, candidates.values())
    const timeline = directorTimeline(movie, candidates.values())
    const { keywords, ...details } = movie
    res.json({ ...details, similar: similar.map(summary), timeline: timeline.map(summary) })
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
