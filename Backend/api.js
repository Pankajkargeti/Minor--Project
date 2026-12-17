import express from 'express'

export function createApi(movies, recommenderUrl) {
  const api = express.Router()
  const byId = new Map(movies.map((movie) => [movie.id, movie]))
  const catalog = movies.map(({ id, title, release_date, runtime, genres }) => ({
    id,
    title,
    year: release_date?.slice(0, 4) ?? null,
    runtime,
    genres,
  }))

  api.get('/movies', (req, res) => res.json(catalog))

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
