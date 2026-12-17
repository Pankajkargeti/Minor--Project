import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import express from 'express'
import { openDatabase } from '../Backend/database.js'
import { createLibrary } from '../Backend/library.js'
import { createMatcher } from '../Backend/match.js'
import { winners } from '../Backend/nights.js'

const movies = Array.from({ length: 14 }, (_, index) => ({
  id: index + 1, title: 'Film ' + (index + 1), runtime: 90, genres: ['Science Fiction', 'Music'],
}))

test('a shared fit comes before a stronger match to one person, with a reason per viewer', () => {
  const matcher = createMatcher([
    { id: 1, genres: ['Science Fiction'], keywords: ['artificial intelligence'], director: ['A'] },
    { id: 2, genres: ['Music'] },
    { id: 3, genres: ['Science Fiction'], keywords: ['artificial intelligence'], director: ['A'], rating: 10 },
    { id: 4, genres: ['Music'], keywords: ['artificial intelligence'], rating: 7 },
  ], [])
  const [best] = matcher.shortlist([[1], [2]], [], 0)
  assert.deepEqual(best, { id: 4, links: [
    { id: 1, reasons: ['Artificial intelligence'] }, { id: 2, reasons: ['Music'] },
  ] })
  assert.equal(matcher.shortlist([[2], [1]], [], 0)[0].id, 4)
  assert.deepEqual(matcher.shortlist([[1], [2]], [], 120), [])
})

test('one pass beats a majority, ties retain group ranking, results wait for all votes', () => {
  const films = movies.slice(0, 4)
  const members = [
    { votes: ['love', 'yes', 'love', 'yes'] },
    { votes: ['love', 'yes', 'yes', 'love'] },
    { votes: ['pass', 'yes', 'yes', 'yes'] },
  ]
  assert.equal(winners([...members, {}], films), null)
  assert.deepEqual(winners(members, films), [{ id: 3, loves: 1 }, { id: 4, loves: 1 }, { id: 2, loves: 0 }])
  assert.deepEqual(winners([...members, { votes: films.map(() => 'pass') }], films), [])
})

test('two private libraries share a night without exposing history, cookies or ballots', async t => {
  const dbPath = await mkdtemp(join(tmpdir(), 'night-test-'))
  const db = await openDatabase({ dbPath })
  const server = express().use('/api/library', createLibrary(db.library, movies, db.rooms)).listen(0, '127.0.0.1')
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await db.close()
    await rm(dbPath, { recursive: true })
  })
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/api/library'
  async function player() {
    const cookie = (await fetch(base)).headers.get('set-cookie').split(';')[0]
    return async (path, body, status = 200, method = body ? 'POST' : 'GET') => {
      const res = await fetch(base + path, { method, headers: { cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body) })
      const data = await res.json()
      assert.equal(res.status, status, JSON.stringify(data))
      return data
    }
  }
  const [host, friend, outsider] = await Promise.all([player(), player(), player()])
  await host('/3', { status: 'watched' }, 200, 'PATCH')
  await friend('/4', { journal: { rating: 8, review: 'private', genres: null } }, 200, 'PATCH')
  for (const favorites of [[], [1, 1], [9999], [1, 2, 3, 4, 5]]) {
    await host('/nights', { name: 'Host', favorites }, 400)
  }
  const { code } = await host('/nights', { name: 'Host', favorites: [1] }, 201)
  const url = '/nights/' + code
  const start = { type: 'start', minutes: 90 }
  await host(url, start, 400)
  const joinRoom = { type: 'join', name: 'Friend', favorites: [2] }
  await friend(url, joinRoom)
  assert.equal((await friend(url, joinRoom)).count, 2)
  await friend(url, start, 403)
  const ballot = await host(url, start)
  assert.deepEqual(ballot.films.map(f => f.id), [5, 6, 7, 8, 9])
  assert.deepEqual(await outsider(url), { code, count: 2, me: -1, phase: 'voting' })
  const vote = { type: 'vote', round: 1, votes: ['pass', 'yes', 'love', 'yes', 'pass'] }
  await outsider(url, vote, 400)
  await friend(url, { ...vote, votes: ['yes'] }, 400)
  await friend(url, vote)
  await friend(url, vote, 400)
  const waiting = await host(url)
  assert.equal(waiting.results, null)
  assert.deepEqual(waiting.members[1], { name: 'Friend', favorites: [2], ready: true })
  assert.doesNotMatch(JSON.stringify(waiting), /owner|votes|review|private|pass|love/)
  const finished = await host(url, { ...vote, votes: ['love', 'yes', 'love', 'pass', 'yes'] })
  assert.deepEqual(finished.results, [{ id: 7, loves: 2 }, { id: 6, loves: 0 }])
  assert.deepEqual((await friend(url)).results, finished.results)
  const second = await host(url, start)
  assert.deepEqual(second.films.map(f => f.id), [10, 11, 12, 13, 14])
  await host(url, vote, 400)
  await host(url, { type: 'lobby' })
  await host(url, { type: 'remove', index: 1 })
  assert.equal((await friend(url)).me, -1)
  await db.rooms.updateOne({ _id: code }, { $set: { expiresAt: new Date(0) } })
  await host(url, undefined, 404)
})
