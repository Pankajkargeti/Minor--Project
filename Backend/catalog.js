import { readFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'

export function loadCatalog() {
  const file = new URL('../ML_Model/movies.csv', import.meta.url)
  const rows = parse(readFileSync(file), { columns: true, skip_empty_lines: true })
  return rows
    .sort((a, b) => b.vote_count - a.vote_count)
    .map((row) => ({
      id: Number(row.id),
      title: row.title,
      release_date: row.release_date || null,
      runtime: Number(row.runtime) || null,
      genres: JSON.parse(row.genres).map((genre) => genre.name),
      tagline: row.tagline,
      overview: row.overview,
    }))
}
