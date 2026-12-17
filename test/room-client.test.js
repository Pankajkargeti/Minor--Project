import assert from 'node:assert/strict'
import test from 'node:test'
import { loadLibrary, requestNight } from '../frontend/src/libraryApi.js'

test('room requests keep the loaded identity and retry only ballot or join conflicts', async t => {
  const responses = [200, 409, 200, 409, 401]
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, ...options })
    const status = responses.shift()
    return Response.json(url === '/api/library' ? { account: { username: 'alex' } } : {}, { status })
  })
  await loadLibrary()
  await requestNight('ABCDE12345', { type: 'vote' })
  await assert.rejects(requestNight('ABCDE12345', { type: 'start' }), { status: 409 })
  await assert.rejects(requestNight('ABCDE12345'), { status: 401 })
  assert.equal(calls.length, 5)
  assert.deepEqual(calls[1], calls[2])
  for (const call of calls.slice(1)) {
    assert.equal(call.url, '/api/library/nights/ABCDE12345')
    assert.equal(call.headers['X-Tracker-User'], 'alex')
  }
})
