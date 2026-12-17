import { existsSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

// Keep the optional personal-use dataset out of the repository. Look up one
// title at a time without constructing millions of JavaScript objects.
const file = new URL('./title.ratings.tsv.gz', import.meta.url)
function loadRatings() {
  if (!existsSync(file)) return
  try {
    return gunzipSync(readFileSync(file))
  } catch {
    console.warn('Could not read IMDb ratings. Using catalog scores.')
  }
}
const ratings = loadRatings()

export function imdbRating(id, data = ratings) {
  if (!id || !data) return null
  const start = data.indexOf('\n' + id + '\t')
  if (start < 0) return null
  const end = data.indexOf('\n', start + 1)
  const [, score, count] = data.toString('utf8', start + 1, end < 0 ? data.length : end).split('\t')
  const rating = Number(score)
  const votes = Number(count)
  if (!(rating > 0 && rating <= 10 && Number.isSafeInteger(votes) && votes > 0)) return null
  return { rating, votes, ratingSource: 'IMDb' }
}
