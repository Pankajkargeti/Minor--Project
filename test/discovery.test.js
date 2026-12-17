import assert from 'node:assert/strict'
import test from 'node:test'
import { collectionsFor, matchMovies, mixLanguages, nextPair, surprisePool } from '../frontend/src/recommendations.js'
import { genreMix } from '../frontend/src/genres.js'

const movies = [
  { id: 1, imdbId: 'tt0000001', genres: ['Comedy'], language: 'fr', runtime: 90, votes: 250, rating: 8 },
  { id: 2, imdbId: 'tt0000002', genres: ['Comedy', 'Horror'], language: 'fr', runtime: 86, votes: 320, rating: 7 },
  { id: 3, imdbId: 'tt0000003', genres: ['Family'], language: 'en', runtime: 88, votes: 800, rating: 8 },
  { id: 4, imdbId: 'tt0000004', genres: ['Family'], language: 'fr', runtime: null, votes: 290, rating: 5 },
]

test('language preferences rotate through a mixed list without removing or duplicating titles', () => {
  const base = Array.from({ length: 24 }, (_, id) => ({ id, language: 'en' }))
  const other = ['ko', 'ko', 'hi', 'hi', 'fr', undefined].map((language, i) => ({ id: i + 24, language }))
  const catalog = [...base, ...other]
  const result = mixLanguages(catalog, ['hi', 'ko'])
  assert.deepEqual(result.slice(0, 12).map(m => m.language),
    ['en', 'hi', 'en', 'en', 'en', 'ko', 'en', 'en', 'en', 'hi', 'en', 'en'])
  assert.equal(result[13], other[1])
  assert.deepEqual(result.filter(m => m.language === 'en'), base)
  assert.deepEqual(result.map(m => m.id).sort((a, b) => a - b), catalog.map(m => m.id))
  assert.deepEqual(mixLanguages(catalog, []), [...base, ...other])
  assert.deepEqual(mixLanguages(catalog, ['ta']), catalog)
  assert.deepEqual(mixLanguages(movies, ['fr']), movies)
})

test('popular picks can bring in less represented films while preserving curated titles and rankings', () => {
  const hindi = { ...movies[0], language: 'hi', votes: 40 }
  const picks = [movies[2], movies[1], movies[3]]
  const trending = [movies[1]]
  const catalog = [movies[2], movies[1], hindi]
  const original = collectionsFor(catalog, picks, trending)
  const mixed = collectionsFor(catalog, picks, trending, ['hi', 'fr'])
  assert.deepEqual(mixed.picks, [movies[2], hindi, movies[1], movies[3]])
  assert.deepEqual(original.picks, picks)
  assert.deepEqual(mixed.trending, original.trending)
  assert.deepEqual(mixed.top, original.top)
  assert.ok(!mixed.world.includes(hindi))
})

test('surprises mix languages after excluding watched and rated films', () => {
  const base = Array.from({ length: 110 }, (_, i) => ({ ...movies[2], id: i + 10 }))
  const preferred = [movies[0], movies[1], { ...movies[0], id: 5 }]
  const pool = surprisePool([...base, ...preferred], { 1: 'watched' }, { 2: { rating: 7 } }, ['fr'])
  assert.equal(pool.length, 100)
  assert.equal(pool[1], preferred[2])
  assert.ok(!pool.includes(movies[0]) && !pool.includes(movies[1]))
})

test('finder combines mood, original language, runtime and custom genres', () => {
  const query = { mood: 'Feel-good', language: 'fr', minutes: '90' }
  assert.deepEqual(matchMovies(movies, query), [movies[0]])
  assert.deepEqual(matchMovies(movies, query, { 1: { genres: ['Action'] } }), [])
  assert.deepEqual(matchMovies(movies, { ...query, minutes: '' }), [movies[0], movies[3]])
  assert.deepEqual(matchMovies(movies, {}), movies)
})

test('surprise never recycles a watched or rated movie, even in a small pool', () => {
  const journal = { 1: { rating: 9 } }
  const entries = { 2: 'watched', 3: 'watchlist' }
  assert.deepEqual(surprisePool(movies, entries, journal), [movies[2]])
  assert.deepEqual(surprisePool(movies, { ...entries, 3: 'watched' }, journal), [movies[3]])
  assert.deepEqual(surprisePool(movies.slice(0, 2), entries, journal), [])
})

test('themed shelves avoid repeating the same posters in their previews', () => {
  const grouped = collectionsFor(movies, [movies[0]], [])
  assert.deepEqual(grouped.world, [movies[1], movies[3]])
  assert.deepEqual(grouped.top, [movies[2]])
  assert.deepEqual(grouped.quick, [])
})

test('genre segments close the ring for ties, duplicates and a single tag', () => {
  const parts = genreMix(['A', 'B', 'C', 'A'], [])
  assert.deepEqual(parts.map(p => [p.percent, p.offset]), [[34, 0], [33, 34], [33, 67]])
  assert.equal(genreMix(['A'], [])[0].percent, 100)
})

test('double features rotate genres and titles across the catalog', () => {
  const catalog = Array.from({ length: 200 }, (_, i) => ({
    ...movies[0], id: i, imdbId: 'tt' + (1000000 + i), genres: ['Genre ' + (i % 5)],
  }))
  const history = []
  for (let i = 0; i < 100; i++) {
    const pair = nextPair(catalog, {}, {}, history)
    assert.ok(!history.slice(-4).some(p => p.genre === pair.genre))
    assert.ok(pair.ids.every(id => catalog[id].genres.includes(pair.genre)))
    history.push(pair)
  }
  assert.equal(new Set(history.flatMap(p => p.ids)).size, 200)
  const recycled = nextPair(catalog, {}, {}, history)
  assert.deepEqual(new Set(recycled.ids), new Set(history[0].ids))
})

test('double features skip watched and rated films, duplicates and unknown runtimes', () => {
  const catalog = [...movies, { ...movies[0], id: 5 }, { ...movies[3], id: 6, rating: 9 }]
  const entries = { 1: 'watchlist', 2: 'watched' }
  assert.deepEqual(new Set(nextPair(catalog, entries, {}).ids), new Set([1, 3]))
  assert.equal(nextPair(catalog, entries, { 3: { rating: 8 } }), null)
  const last = { ids: [1, 2], genre: 'Comedy' }
  assert.ok(nextPair(movies, {}, {}, [last]).ids.includes(3))
})

test('all curated picks have four or five independent links to published film reviews', async () => {
  const { default: picks } = await import('../Backend/picks.json', { with: { type: 'json' } })
  const { default: critics } = await import('../frontend/src/critics.json', { with: { type: 'json' } })
  const links = new Set()
  for (const { imdbId } of picks) {
    const reviews = critics[imdbId]
    assert.ok(reviews?.length >= 4 && reviews.length <= 5, imdbId)
    for (const { url, summary, source } of reviews) {
      assert.equal(new URL(url).protocol, 'https:')
      assert.ok(source && summary.trim())
      assert.ok(!links.has(url), url)
      links.add(url)
    }
  }
})
