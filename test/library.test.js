import assert from 'node:assert/strict'
import test from 'node:test'
import { filterMovies, mergeMovies, readJournal, readLibrary, toggleMovie, updateJournal } from '../frontend/src/library.js'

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

test('journal entries round-trip, edit and clear independently of watch status', () => {
  const blank = { rating: null, review: '', genres: null }
  const id = 'tt15239678'
  const first = updateJournal({}, id, { ...blank, rating: 10 })
  const edited = updateJournal(first, id, { ...blank, review: '  Worth a rewatch.\n ' })
  const both = updateJournal(edited, 42, { ...blank, genres: [] })
  assert.equal(first[id].rating, 10)
  assert.equal(edited[id].rating, null)
  assert.equal(edited[id].review, 'Worth a rewatch.')
  assert.deepEqual(readJournal(JSON.stringify(both)), both)
  assert.deepEqual(updateJournal(both, 42, blank), edited)
  assert.deepEqual(updateJournal(edited, id, { ...blank, review: '  ' }), {})
})

test('invalid journal records cannot replace valid ratings, reviews and genre lists', () => {
  const item = { rating: 1, review: '', genres: null, updatedAt: 7 }
  assert.deepEqual(readJournal(null), {})
  assert.deepEqual(readJournal(JSON.stringify({
    1: item, invalid: item, 2: { ...item, rating: 11 }, 3: { ...item, rating: 0 },
    4: { ...item, rating: 2.5 }, 5: { ...item, review: 'x'.repeat(2001) },
    6: { ...item, genres: [null] }, 7: { ...item, updatedAt: 'yesterday' },
  })), { 1: item })
})

test('journal search, custom genres and personal scores compose without changing catalog data', () => {
  const movies = [
    { id: 1, title: 'One', rating: 9, genres: ['Drama'] },
    { id: 2, title: 'Two', rating: 6, genres: ['Drama'] },
    { id: 3, title: 'Three', rating: 8, genres: ['Comedy'] },
  ]
  const journal = {
    1: { rating: 5, review: 'Funny ending', genres: ['Comedy'], updatedAt: 2 },
    2: { rating: 10, review: '', genres: null, updatedAt: 1 },
  }
  const ids = (options) => filterMovies(movies, { 1: 'watched' }, {
    query: '', genre: '', sort: 'votes', view: 'journal', ...options,
  }, journal).map(m => m.id)
  assert.deepEqual(ids({}), [1, 2])
  assert.deepEqual(ids({ query: 'FUNNY', genre: 'Comedy' }), [1])
  assert.deepEqual(ids({ view: 'watched', genre: 'Drama' }), [])
  assert.deepEqual(ids({ view: 'watched', genre: 'Comedy' }), [1])
  assert.deepEqual(ids({ view: 'discover', genre: 'Comedy' }), [1, 3])
  assert.deepEqual(ids({ view: 'discover', sort: 'mine' }), [2, 1, 3])
  assert.deepEqual(ids({ view: 'discover', sort: 'rating' }), [1, 3, 2])
  assert.deepEqual(movies[0].genres, ['Drama'])
})
