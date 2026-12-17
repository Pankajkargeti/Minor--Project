import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import express from 'express'
import { openDatabase } from '../Backend/database.js'
import { createLibrary } from '../Backend/library.js'

const film = { id: 42, title: 'Test', genres: ['Comedy'], imdbId: 'tt1234567' }
const live = { id: 'tt9876543', title: 'Live', genres: ['Drama'] }
const entry = { rating: 9, review: 'Loved it', genres: [] }
const empty = { entries: {}, journal: {}, details: {} }

async function start(dbPath) {
  const db = await openDatabase({ dbPath })
  const app = express().use('/api/library', createLibrary(db.library, [film]))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port + '/api/library'
  return {
    call(cookie, path = '', method = 'GET', body) {
      return fetch(url + path, {
        method, headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
    },
    async close() {
      await new Promise(resolve => server.close(resolve))
      await db.close()
    },
  }
}

test('Express library with persistent MongoDB', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'tracker-test-'))
  let app = await start(dir)
  t.after(async () => {
    await app.close()
    await rm(dir, { recursive: true })
  })
  const first = await app.call('')
  const cookie = first.headers.get('set-cookie').split(';')[0]
  assert.match(first.headers.get('set-cookie'), /HttpOnly/)
  assert.equal(first.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await first.json(), empty)
  const read = async () => (await app.call(cookie)).json()
  const patch = (data, id = 42) => app.call(cookie, '/' + id, 'PATCH', data)

  await t.test('validates input and requires a library cookie', async () => {
    assert.equal((await app.call('', '/42', 'PATCH', { status: 'watched' })).status, 401)
    for (const data of [
      {}, { status: 'other' }, { status: { $gt: '' } }, { journal: { ...entry, rating: 0 } },
      { journal: { ...entry, rating: 4.5 } }, { journal: { ...entry, review: 'x'.repeat(2001) } },
      { journal: { ...entry, genres: [null] } }, { movie: live, status: 'watched' },
      { journal: { ...entry, updatedAt: 7 } }, { owner: 'other', status: 'watched' },
    ]) assert.equal((await patch(data)).status, 400)
    for (const id of ['invalid', '99', 'tt1234567']) {
      assert.equal((await patch({ status: 'watched' }, id)).status, 400)
    }
    assert.deepEqual(await read(), empty)
  })

  await t.test('isolates libraries and preserves independent edits across a database restart', async () => {
    assert.equal((await patch({ status: 'watchlist' })).status, 200)
    await Promise.all([patch({ status: 'watched' }), patch({ journal: entry })])
    const saved = await read()
    assert.deepEqual(saved.entries, { 42: 'watched' })
    assert.deepEqual(saved.details[42], { ...film, year: null })
    assert.ok(saved.journal[42].updatedAt > 0)
    assert.deepEqual(saved.journal[42], { ...entry, updatedAt: saved.journal[42].updatedAt })
    assert.deepEqual(await (await app.call('')).json(), empty)
    await app.close()
    app = await start(dir)
    assert.deepEqual(await read(), saved)
    await patch({ status: null })
    assert.deepEqual((await read()).journal, saved.journal)
    assert.equal((await patch({ journal: null })).status, 204)
    assert.deepEqual(await read(), empty)
  })

  await t.test('imports old data once and retains snapshots for live-only films', async () => {
    const batch = [
      { id: 42, status: 'watchlist' },
      { id: live.id, movie: live, journal: { ...entry, updatedAt: 7 } },
    ]
    const migrate = () => app.call(cookie, '/import', 'POST', batch)
    assert.equal((await migrate()).status, 204)
    assert.equal((await read()).journal[live.id].updatedAt, 7)
    await patch({ status: 'watched' })
    await patch({ movie: live, status: 'watchlist', journal: null }, live.id)
    assert.equal((await migrate()).status, 204)
    const result = await read()
    assert.deepEqual(result.entries, { 42: 'watched', [live.id]: 'watchlist' })
    assert.deepEqual(result.journal, {})
    assert.equal(result.details[live.id].title, live.title)
    for (const id of [42, live.id]) {
      assert.equal((await app.call(cookie, '/' + id, 'DELETE')).status, 204)
    }
    assert.deepEqual(await read(), empty)
  })
})
