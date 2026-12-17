import assert from 'node:assert/strict'

const site = new URL(process.argv[2] || 'http://127.0.0.1:3050')
assert.ok(site.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(site.hostname))
const library = '/api/library'

async function call(path, { cookie, method = 'GET', body, expected = 200 } = {}) {
  const response = await fetch(new URL(path, site), {
    method, redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { ...(cookie && { cookie }), ...(body && { 'Content-Type': 'application/json' }) },
    body: JSON.stringify(body),
  })
  assert.equal(response.status, expected, method + ' ' + path + ' returned ' + response.status)
  return response
}

async function freshGuest() {
  const response = await call(library)
  assert.match(response.headers.get('cache-control') || '', /no-store/)
  const header = response.headers.getSetCookie().find(item => item.startsWith('tracker='))
  assert.ok(header?.includes('HttpOnly') && header.includes('SameSite=Strict'), 'Missing private guest cookie')
  if (site.protocol === 'https:') assert.ok(header.includes('Secure'), 'Expected a secure cookie')
  const data = await response.json()
  assert.ok(!data.account && !Object.keys(data.details).length, 'Expected an empty, anonymous library')
  return header.split(';')[0]
}

for (const path of ['/', '/movie/tt15239678']) {
  const html = await (await call(path)).text()
  assert.match(html, /id="root"/)
  assert.ok(html.includes('<title>Row Seven</title>'), 'Expected the Row Seven site at ' + path)
}
const catalog = await (await call('/api/movies')).json()
assert.ok(catalog.length >= 4803 && catalog.some(movie => movie.id === 19995))
const dune = await (await call('/api/films/tt15239678?local=1')).json()
assert.equal(dune.similar.length, 6)
assert.ok((await (await call('/api/picks')).json()).length >= 24)
console.log(site.origin, 'home, movie deep link, catalog, picks and similar films passed')

const cookie = await freshGuest()
const read = async () => (await call(library, { cookie })).json()
const path = library + '/19995'
try {
  await call(path, { cookie, method: 'PATCH', body: {
    status: 'watchlist', journal: { rating: 9, review: 'Private release check', genres: null },
  } })
  const saved = await read()
  assert.equal(saved.entries[19995], 'watchlist')
  assert.equal(saved.journal[19995].rating, 9)
  assert.ok(!saved.journal[19995].public)
  assert.ok(await freshGuest() !== cookie, 'Guest cookies should be distinct')
} finally {
  await call(path, { cookie, method: 'DELETE', expected: 204 })
}
assert.ok(!Object.keys((await read()).details).length, 'Test record still present')
console.log('Guest cookies, private journal, independent library and cleanup passed')

const feed = await (await call(library + '/social/reviews?limit=1', { cookie })).json()
assert.ok(Array.isArray(feed.reviews))
await call(library + '/social/groups', { cookie, expected: 401 })
await call(library + '/nights/invalid', { cookie, expected: 404 })
console.log('Public feed, group access and room validation passed')
