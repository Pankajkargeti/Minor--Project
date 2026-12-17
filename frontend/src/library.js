export const storageKey = 'movie-tracker.library.v1'
export const detailsKey = 'movie-tracker.saved-films.v1'
export const journalKey = 'movie-tracker.journal.v1'
export const reviewLimit = 2000

// Keep the existing journal's integer half-star units and the providers' raw
// scores. Only the display scale changes, including for old saved movies.
export function stars(value) {
  return value == null ? null : Math.round(value * 5) / 10
}

function records(raw) {
  const data = JSON.parse(raw ?? '{}')
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid library')
  return Object.entries(data).filter(([id]) => /^(?:\d+|tt\d{7,10})$/.test(id))
}

export function readLibrary(raw) {
  return Object.fromEntries(records(raw).filter(([, status]) => ['watchlist', 'watched'].includes(status)))
}

export function readJournal(raw) {
  return Object.fromEntries(records(raw).filter(([, item]) =>
    item && (item.rating === null || (Number.isInteger(item.rating) && item.rating >= 1 && item.rating <= 10)) &&
    typeof item.review === 'string' && item.review.length <= reviewLimit &&
    (item.genres === null || (Array.isArray(item.genres) && item.genres.every(g => typeof g === 'string' && g.trim()))) &&
    Number.isFinite(item.updatedAt) && (item.rating || item.review.trim() || item.genres),
  ))
}

export function updateJournal(journal, id, { rating, review, genres }) {
  const next = { ...journal }
  review = review.trim()
  if (rating || review || genres) next[id] = { rating, review, genres, updatedAt: Date.now() }
  else delete next[id]
  return next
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

export function filterMovies(movies, library, { view, query, genre, sort, journalFilter }, journal = {}) {
  const search = query.trim().toLowerCase()
  const results = movies.filter((movie) => {
    const entry = journal[movie.id]
    const inView = view === 'discover' || (view === 'journal' ? !!entry : library[movie.id] === view)
    if (view === 'journal' && journalFilter) {
      if (journalFilter === 'reviews' ? !entry?.review.trim() : entry?.rating !== Number(journalFilter)) return false
    }
    return inView && (!genre || (entry?.genres ?? movie.genres).includes(genre)) &&
      (movie.title.toLowerCase().includes(search) || (view === 'journal' && entry.review.toLowerCase().includes(search)))
  })
  if (sort === 'title') results.sort((a, b) => a.title.localeCompare(b.title))
  if (sort === 'year') results.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
  if (sort === 'rating') results.sort((a, b) => b.rating - a.rating)
  if (sort === 'mine') results.sort((a, b) => (journal[b.id]?.rating ?? 0) - (journal[a.id]?.rating ?? 0))
  if (sort === 'votes' && view === 'journal') {
    results.sort((a, b) => journal[b.id].updatedAt - journal[a.id].updatedAt)
  } else if (sort === 'votes' && search) {
    results.sort((a, b) => Number(b.title.toLowerCase() === search) - Number(a.title.toLowerCase() === search))
  }
  return results
}
