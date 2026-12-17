import { readFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'

export function loadCatalog() {
  const credits = new Map()
  const fileCredits = new URL('../ML_Model/credits.csv', import.meta.url)
  parse(readFileSync(fileCredits), {
    columns: true,
    on_record(row) {
      const crew = JSON.parse(row.crew)
      credits.set(row.movie_id, {
        director: crew.filter(person => person.job === 'Director').map(person => person.name),
        cast: JSON.parse(row.cast).slice(0, 5).map(person => person.name),
      })
      return null
    },
  })
  const links = new URL('./imdb.csv', import.meta.url)
  const ids = new Map(parse(readFileSync(links), { from_line: 2 }))
  const file = new URL('../ML_Model/movies.csv', import.meta.url)
  const rows = parse(readFileSync(file), { columns: true, skip_empty_lines: true })
  return rows
    .sort((a, b) => b.vote_count - a.vote_count)
    .map((row) => ({
      id: Number(row.id),
      imdbId: ids.get(row.id),
      rating: Number(row.vote_average) || null,
      votes: Number(row.vote_count),
      title: row.title,
      language: row.original_language,
      release_date: row.release_date || null,
      runtime: Number(row.runtime) || null,
      genres: JSON.parse(row.genres).map((genre) => genre.name),
      keywords: JSON.parse(row.keywords).map(keyword => keyword.name),
      country: JSON.parse(row.production_countries).map(country => country.name).join(', '),
      ...credits.get(row.id),
      tagline: row.tagline,
      overview: row.overview,
    }))
}
