import assert from 'node:assert/strict'
import test from 'node:test'
import { filterMovies } from '../frontend/src/library.js'
import { viewingStats } from '../frontend/src/viewer.js'

test('profile counts each watched title once and keeps watch time separate from ratings', () => {
  const movies = [
    { id: 1, language: 'fr', year: '1998', runtime: 96, genres: ['Comedy', 'Comedy'] },
    { id: 2, language: 'fr', year: 1999, runtime: null, genres: ['Drama', 'Comedy'] },
    { id: 'tt1234567', language: 'xx', year: null, runtime: 112, genres: [] },
    { id: 4, language: 'es', year: '2022', runtime: 90, genres: ['Action'] },
  ]
  const stats = viewingStats(movies, {
    entries: { 1: 'watched', 2: 'watched', tt1234567: 'watched', 4: 'watchlist' },
    journal: {
      1: { rating: 8, updatedAt: 2, review: '' },
      2: { rating: 7, review: 'Great!' },
      tt1234567: { rating: 8, updatedAt: 3 },
      4: { rating: 10, updatedAt: 1 },
    },
  })
  assert.deepEqual(stats, {
    watched: 3, minutes: 208, known: 2, watchlist: 1, reviews: 1, languages: 1, decades: 1, genres: 2,
    topGenres: [['Comedy', 2], ['Drama', 1]], favorites: [movies[3], movies[2], movies[0]],
  })
})

test('empty profile has no invented favorites, genres or time', () => {
  const stats = viewingStats([], { entries: {}, journal: {} })
  assert.equal(stats.minutes, 0)
  assert.deepEqual(stats.topGenres, [])
  assert.deepEqual(stats.favorites, [])
})

test('profile links can filter journal by review or half-star score together with genre and search', () => {
  const movies = [
    { id: 1, title: 'First', genres: ['Drama'] },
    { id: 2, title: 'Second', genres: ['Comedy'] },
    { id: 3, title: 'Third', genres: ['Drama'] },
  ]
  const journal = {
    1: { rating: 9, review: 'Great' },
    2: { rating: 9, review: '' },
    3: { rating: null, review: 'Loved it' },
  }
  const filter = (journalFilter, genre = '', query = '') => filterMovies(movies, {}, {
    view: 'journal', journalFilter, genre, query,
  }, journal).map(m => m.id)
  assert.deepEqual(filter('reviews'), [1, 3])
  assert.deepEqual(filter('9'), [1, 2])
  assert.deepEqual(filter('9', 'Drama', 'great'), [1])
  assert.deepEqual(filter('8'), [])
})
