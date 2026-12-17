export const storageKey = 'movie-tracker.library.v1'
export const detailsKey = 'movie-tracker.saved-films.v1'

export function readLibrary(raw) {
  const data = JSON.parse(raw ?? '{}')
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid library')
  return Object.fromEntries(
    Object.entries(data).filter(
      ([id, status]) => /^(?:\d+|tt\d{7,10})$/.test(id) && ['watchlist', 'watched'].includes(status),
    ),
  )
}

export function toggleMovie(library, id, status) {
  const next = { ...library }
  if (next[id] === status) delete next[id]
  else next[id] = status
  return next
}

export function mergeMovies(...lists) {
  const movies = new Map()
  for (const list of lists) {
    for (const movie of list) {
      if (!movies.has(movie.id)) movies.set(movie.id, movie)
    }
  }
  return Array.from(movies.values())
}

export function filterMovies(movies, library, { view, query, genre, sort }) {
  const search = query.trim().toLowerCase()
  const results = movies.filter(
    (movie) =>
      (view === 'discover' || library[movie.id] === view) &&
      (!genre || movie.genres.includes(genre)) &&
      movie.title.toLowerCase().includes(search),
  )
  if (sort === 'title') results.sort((a, b) => a.title.localeCompare(b.title))
  if (sort === 'year') results.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
  if (sort === 'rating') results.sort((a, b) => b.rating - a.rating)
  if (sort === 'votes' && search) {
    results.sort((a, b) => Number(b.title.toLowerCase() === search) - Number(a.title.toLowerCase() === search))
  }
  return results
}
