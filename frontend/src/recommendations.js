// Original language, not the list of available dubs or subtitles.
const names = new Intl.DisplayNames(['en'], { type: 'language' })
export function languageName(code) {
  if (code === 'cn') return 'Cantonese'
  if (code === 'xx') return ''
  return code && names.of(code)
}

// Give each chosen language a turn near the front, one slot in four.
// Curated shelves can borrow titles from the catalog without losing any picks.
export function mixLanguages(movies, preferred = [], extras = []) {
  if (!preferred.length || !movies.length) return movies
  const groups = new Map(preferred.map(code => [code, []]))
  for (const movie of movies) groups.get(movie.language)?.push(movie)
  if (extras.length) {
    const included = new Set(movies.map(movie => movie.id))
    for (const movie of extras) {
      if (!included.has(movie.id)) groups.get(movie.language)?.push(movie)
    }
  }
  const queues = [...groups.values()].filter(group => group.length)
  const mixed = movies.slice()
  const limit = Math.min(movies.length, Math.max(24, queues.length * 4))
  for (let slot = 1; slot < limit && queues.length; slot += 4) {
    const queue = queues.shift()
    const movie = queue.shift()
    if (queue.length) queues.push(queue)
    const index = mixed.findIndex(item => item.id === movie.id)
    if (index >= 0 && index <= slot) continue
    if (index >= 0) mixed.splice(index, 1)
    mixed.splice(slot, 0, movie)
  }
  return mixed
}

export const moods = {
  'Feel-good': ['Comedy', 'Family', 'Music'],
  'Adrenaline': ['Action', 'War'],
  'Mind-bending': ['Science Fiction', 'Mystery'],
  'Romantic': ['Romance'],
  'Dark': ['Thriller', 'Crime', 'Horror'],
  'Magical': ['Fantasy', 'Animation'],
}

export function matchMovies(movies, { mood, language, minutes }, journal = {}) {
  return movies.filter(movie => {
    if (language && movie.language !== language) return false
    if (minutes && (!movie.runtime || movie.runtime > Number(minutes))) return false
    const genres = journal[movie.id]?.genres ?? movie.genres
    if (mood === 'Feel-good' && genres.some(g => ['Horror', 'Thriller', 'Crime', 'War'].includes(g))) return false
    return !mood || moods[mood].some(genre => genres.includes(genre))
  })
}

export function surprisePool(matches, entries, journal, preferred) {
  const unseen = matches.filter(movie => entries[movie.id] !== 'watched' && !journal[movie.id]?.rating)
  const favorites = unseen.filter(movie => movie.rating >= 6.5 && movie.imdbId)
  return favorites.length ? mixLanguages(favorites, preferred).slice(0, 100) : unseen
}

export function collectionsFor(movies, picks, trending, preferred = []) {
  const popular = movies.filter(m => m.imdbId && (m.votes >= 100 || preferred.includes(m.language)))
  const byScore = (a, b) => b.rating - a.rating
  const top = movies.filter(m => m.votes >= 500).sort(byScore)
  const reserved = new Set([...trending.slice(0, 12), ...top.slice(0, 12)].map(m => m.id))
  const extras = preferred.length ? movies.filter(m => preferred.includes(m.language) && !reserved.has(m.id) && m.votes > 0) : []
  const recommendations = mixLanguages(picks, preferred, extras)
  for (const movie of recommendations.slice(0, 12)) reserved.add(movie.id)
  function shelf(test) {
    const list = mixLanguages(popular.filter(m => !reserved.has(m.id) && test(m)), preferred)
    for (const movie of list.slice(0, 12)) reserved.add(movie.id)
    return list
  }
  return {
    picks: recommendations, trending, top,
    world: shelf(m => m.language && m.language !== 'en'),
    quick: shelf(m => m.runtime > 0 && m.runtime <= 90),
    animation: shelf(m => m.genres.includes('Animation')),
    classics: shelf(m => m.year && Number(m.year) < 1990),
    midnight: shelf(m => m.genres.includes('Horror') || m.genres.includes('Thriller')),
  }
}

// Keep the two films connected, but rotate the theme and look across decades
// and languages. In a small library, reuse the oldest suggestions first.
export function nextPair(catalog, entries, journal, history = []) {
  const seen = new Set()
  const pool = catalog.filter(movie => {
    if (!movie.imdbId || seen.has(movie.imdbId) || !(movie.runtime > 0) ||
      entries[movie.id] === 'watched' || journal[movie.id]?.rating ||
      !(movie.rating >= 6.5 && movie.votes >= 100)) return false
    seen.add(movie.imdbId)
    return true
  })
  if (pool.length < 2) return null
  const recent = new Set(history.flatMap(pair => pair.ids))
  const fresh = pool.filter(movie => !recent.has(movie.id))
  for (const pair of history) {
    if (fresh.length >= 2) break
    for (const movie of pool) {
      if (pair.ids.includes(movie.id) && recent.delete(movie.id)) fresh.push(movie)
      if (fresh.length >= 2) break
    }
  }
  const genres = new Map()
  for (const movie of fresh) {
    for (const genre of movie.genres) {
      if (!genres.has(genre)) genres.set(genre, [])
      genres.get(genre).push(movie)
    }
  }
  const pick = list => list[Math.floor(Math.random() * list.length)]
  const themes = [...genres.keys()].filter(key => genres.get(key).length >= 2)
  const rotated = themes.filter(key => !history.slice(-4).some(pair => pair.genre === key))
  const genre = pick(rotated.length ? rotated : themes)
  const choices = genres.get(genre) ?? fresh
  const first = pick(choices)
  const others = choices.filter(movie => movie.id !== first.id)
  const contrast = others.filter(movie => movie.language !== first.language || Math.abs(movie.year - first.year) >= 10)
  const second = pick(contrast.length ? contrast : others)
  return { ids: [first.id, second.id], genre }
}
