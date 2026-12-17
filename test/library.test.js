import assert from 'node:assert/strict'
import test from 'node:test'
import { filterMovies, mergeMovies, readLibrary, toggleMovie } from '../frontend/src/library.js'

test('marking a saved film watched moves it and pressing again clears it', () => {
  const saved = toggleMovie({}, 1, 'watchlist')
  const watched = toggleMovie(saved, 1, 'watched')
  assert.deepEqual(saved, { 1: 'watchlist' })
  assert.deepEqual(readLibrary(JSON.stringify(watched)), { 1: 'watched' })
  assert.deepEqual(toggleMovie(watched, 1, 'watched'), {})
})

test('storage accepts only film IDs and recognized statuses', () => {
  assert.deepEqual(readLibrary(null), {})
  assert.deepEqual(readLibrary('{"42":"watched","1":"other","x":"watchlist"}'), { 42: 'watched' })
  assert.throws(() => readLibrary('bad JSON'))
  assert.throws(() => readLibrary('[]'))
})

test('title search, genre and list filters compose, including films with the same title', () => {
  const movies = [
    { id: 1, title: 'King Kong', year: '1933', genres: ['Adventure'] },
    { id: 2, title: 'King Kong', year: '2005', genres: ['Adventure', 'Drama'] },
    { id: 3, title: 'Another film', year: null, genres: ['Adventure'] },
  ]
  const library = { 1: 'watched', 2: 'watchlist' }
  const filters = { query: ' KONG ', genre: 'Adventure', sort: 'year', view: 'discover' }
  const ids = (overrides) => filterMovies(movies, library, { ...filters, ...overrides }).map((m) => m.id)
  assert.deepEqual(ids({}), [2, 1])
  assert.deepEqual(ids({ view: 'watched' }), [1])
  assert.deepEqual(ids({ genre: 'Drama' }), [2])
  assert.deepEqual(ids({ query: '', sort: 'title' }), [3, 1, 2])
  assert.deepEqual(ids({ query: '', sort: 'votes' }), [1, 2, 3])
})

test('new titles can be saved with IMDb IDs and duplicates keep the richest source first', () => {
  const movie = { id: 'tt15239678', title: 'Dune: Part Two', rating: 8.4, genres: [] }
  const saved = toggleMovie({}, movie.id, 'watchlist')
  assert.deepEqual(readLibrary(JSON.stringify(saved)), saved)
  const merged = mergeMovies([movie], [{ ...movie, rating: null }, { id: 1, title: 'Dune', rating: 7.8, genres: [] }])
  assert.equal(merged.length, 2)
  assert.equal(merged[0].rating, 8.4)
  const rated = filterMovies(merged, {}, { view: 'discover', query: '', sort: 'rating' })
  assert.equal(rated[0].title, 'Dune: Part Two')
})
