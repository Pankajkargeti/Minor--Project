import assert from 'node:assert/strict'
import test from 'node:test'
import { imdbRating } from '../Backend/ratings.js'
import { similarMovies } from '../Backend/similar.js'

test('IMDb scores use exact IDs and require valid votes from the same row', () => {
  const data = Buffer.from('tconst\taverageRating\tnumVotes\ntt12345678\t6\t0\ntt1234567\t8.4\t98765')
  assert.deepEqual(imdbRating('tt1234567', data), { ratingSource: 'IMDb', rating: 8.4, votes: 98765 })
  assert.equal(imdbRating('tt12345678', data), null)
  assert.equal(imdbRating('tt123456', data), null)
  assert.equal(imdbRating('tt1234567', null), null)
})

test('similar movies favor shared themes and filmmakers and exclude unrelated films and aliases', () => {
  const movie = { id: 1, imdbId: 'tt1234567', title: 'First', genres: ['Drama'], keywords: [1], director: ['A'] }
  const genre = { id: 2, title: 'Second', genres: ['Drama'], rating: 9, votes: 10000 }
  const theme = { id: 3, title: 'Third', genres: ['Crime', 'Drama'], keywords: [1], director: ['A'] }
  const unrelated = { id: 4, title: 'Fourth', genres: ['Crime'] }
  const alias = { ...movie, id: movie.imdbId }
  const candidates = [movie, alias, unrelated, genre, theme]
  assert.deepEqual(similarMovies(movie, candidates), [theme, genre])
  assert.deepEqual(similarMovies(movie, candidates, 1), [theme])
  assert.deepEqual(similarMovies(movie, [unrelated]), [])
})
