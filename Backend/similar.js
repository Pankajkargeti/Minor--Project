function shared(left = [], right = []) {
  return left.filter(value => right.includes(value)).length
}

// A chronological window around the current film, including co-directors.
export function directorTimeline(movie, candidates) {
  if (!movie.director?.length || !movie.year) return []
  const films = [movie]
  for (const other of candidates) {
    if (!other.year || other.id === movie.id || (movie.imdbId && movie.imdbId === other.imdbId)) continue
    if (shared(movie.director, other.director)) films.push(other)
  }
  if (films.length === 1) return []
  films.sort((a, b) => Number(a.year) - Number(b.year))
  const start = Math.max(0, Math.min(films.indexOf(movie) - 2, films.length - 6))
  return films.slice(start, start + 6)
}

// Use the same library IDs as search. Require a shared theme, genre or
// filmmaker before letting audience size and release year break ties.
export function similarMovies(movie, candidates, limit = 6) {
  const ranked = []
  const series = movie.title.split(':')[0].toLowerCase()
  for (const other of candidates) {
    if (other.id === movie.id || (movie.imdbId && movie.imdbId === other.imdbId)) continue
    const genres = shared(movie.genres, other.genres)
    const themes = shared(movie.keywords, other.keywords)
    const director = shared(movie.director, other.director)
    const sequel = series.length >= 4 && other.title.split(':')[0].toLowerCase() === series
    if (!genres && !themes && !director && !sequel) continue
    const overlap = 2 * genres / (movie.genres.length + other.genres.length || 1)
    const years = Math.abs(Number(movie.year) - Number(other.year))
    const score = 5 * overlap + Math.min(themes, 4) * 1.8 + director * 4 +
      shared(movie.cast, other.cast) + (sequel ? 5 : 0) +
      (years < 10 ? 0.5 : 0) + (other.rating || 0) / 10 +
      Math.min(1, Math.log10(1 + (other.votes || 0)) / 4)
    ranked.push({ other, score })
  }
  return ranked.sort((a, b) => b.score - a.score).slice(0, limit).map(({ other }) => other)
}
