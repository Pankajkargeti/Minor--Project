import assert from 'node:assert/strict'
import test from 'node:test'
import { createCinemeta } from '../Backend/cinemeta.js'

test('live requests encode titles, retry failures and cache normalized results', async () => {
  let calls = 0
  const service = createCinemeta(async (url) => {
    assert.ok(url.endsWith('/search=A%20%26%20B.json'))
    if (++calls === 1) return new Response(null, { status: 503 })
    return Response.json({ metas: [
      { type: 'series', name: 'Other', id: 'tt1234567' },
      { type: 'movie', name: 'A & B', id: 'tt7654321', runtime: '131 min',
        imdbRating: '7.4', genres: ['Sci-Fi'], trailerStreams: [{ ytId: 'invalid/path' }] },
    ] })
  })
  await assert.rejects(service.search('A & B'))
  const results = await service.search('A & B')
  assert.equal(results.length, 1)
  assert.equal(results[0].rating, 7.4)
  assert.equal(results[0].runtime, 131)
  assert.equal(results[0].trailer, undefined)
  assert.deepEqual(results[0].genres, ['Science Fiction'])
  assert.deepEqual(await service.search('A & B'), results)
  assert.equal(calls, 2)
})
