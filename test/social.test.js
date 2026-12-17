import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import express from 'express'
import { openDatabase } from '../Backend/database.js'
import { createLibrary } from '../Backend/library.js'

const film = { id: 42, title: 'The Movie', genres: ['Drama'], imdbId: 'tt1234567' }
const entry = { rating: 7, genres: null, review: 'My private notes' }
const signup = '/social/signup'
const login = '/social/login'
const credentials = { username: 'Alice', password: 'film77' }

test('accounts, reviews and shared spaces', async t => {
  const dbPath = await mkdtemp(join(tmpdir(), 'tracker-social-'))
  const { db, library, rooms, close } = await openDatabase({ dbPath })
  const app = express().use('/api/library', createLibrary(library, [film], rooms, db))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await close()
    await rm(dbPath, { recursive: true })
  })
  const url = 'http://127.0.0.1:' + server.address().port + '/api/library'
  async function browser() {
    const cookies = new Map()
    async function call(path = '', body, status = 200, method = body ? 'POST' : 'GET') {
      const cookie = [...cookies.values()].join('; ')
      const result = await fetch(url + path, {
        method, headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      for (const item of result.headers.getSetCookie()) {
        assert.match(item, /HttpOnly/)
        cookies.set(item.split('=')[0], item.split(';')[0])
      }
      const data = result.status === 204 ? null : await result.json()
      assert.equal(result.status, status, path + ' ' + JSON.stringify(data))
      return data
    }
    await call()
    return call
  }
  const alice = await browser(), bob = await browser(), guest = await browser()
  const edit = (journal, status = 200) => alice('/42', { journal }, status, 'PATCH')

  await t.test('MongoDB enforces one row per library title and expires temporary records', async () => {
    const indexes = await library.indexes()
    assert.ok(indexes.some(index => index.unique && index.key.owner === 1 && index.key.movieId === 1))
    for (const name of ['nights', 'sessions', 'authAttempts']) {
      const indexes = await db.collection(name).indexes()
      assert.ok(indexes.some(index => index.key.expiresAt === 1 && index.expireAfterSeconds === 0), name)
    }
  })

  await t.test('signup claims the guest library and supports case-insensitive sign-in on another device', async () => {
    await edit({ ...entry, public: true }, 400)
    await alice('/42', { status: 'watched', journal: entry }, 200, 'PATCH')
    await alice(signup, credentials, 204)
    await bob(signup, { ...credentials, username: 'alice' }, 409)
    await bob(signup, { ...credentials, username: 'bob' }, 204)
    const device = await browser()
    await device(login, { ...credentials, password: 'incorrect' }, 401)
    await device(login, { ...credentials, username: 'ALICE' }, 204)
    assert.equal((await device()).account.username, 'alice')
    assert.equal((await device()).journal[42].review, entry.review)
    assert.deepEqual((await bob()).entries, {})
    assert.deepEqual((await bob('/social/reviews')).reviews, [])
    const settings = { name: 'Movie pal', top: [42], avatar: '/avatars/noir.svg', cover: '/spotlight/tt0816692.webp' }
    await alice('/social/profile', settings, 204, 'PUT')
    for (const preferredLanguages of ['hi', ['hi', 'hi'], ['xx'], ['Hindi']]) {
      await alice('/social/profile', { ...settings, preferredLanguages }, 400, 'PUT')
    }
    const updated = { ...settings, preferredLanguages: ['hi', 'ko'] }
    await alice('/social/profile', updated, 204, 'PUT')
    assert.deepEqual((await device()).account.profile, updated)
    const profile = await bob('/social/people/alice')
    assert.equal(profile.name, 'Movie pal')
    assert.equal(profile.reviews, 0)
    for (const key of ['hash', 'salt', 'top', 'preferredLanguages', 'owner', 'journal']) assert.ok(!(key in profile))
  })

  await t.test('guests can find and open profiles without accessing private data or member actions', async () => {
    const { people } = await guest('/social/people?q=AL')
    assert.equal(people.length, 1)
    const profile = await guest('/social/people/alice')
    assert.deepEqual(profile, { ...people[0], followers: 0, following: 0, reviews: 0 })
    assert.deepEqual(people[0], {
      username: 'alice', name: 'Movie pal', avatar: '/avatars/noir.svg', cover: '/spotlight/tt0816692.webp', followed: false,
    })
    assert.equal((await guest('/social/people')).people.length, 2)
    await guest('/social/people/unknown', undefined, 404)
    await guest('/social/people?list=followers', undefined, 401)
    await guest('/social/people?list=following', undefined, 401)
    await guest('/social/people/alice', { follow: true }, 401, 'PUT')
    await guest('/social/groups', undefined, 401)
    assert.deepEqual((await guest('/social/reviews?author=alice')).reviews, [])
  })

  await t.test('public reviews, following, likes and replies respect privacy changes', async () => {
    const share = { ...entry, review: 'Great score', public: true }
    await edit(share)
    const [review] = (await guest('/social/reviews?movie=42')).reviews
    assert.equal(review.author.username, 'alice')
    assert.equal(review.review, share.review)
    assert.ok(!JSON.stringify(review).includes('watched'))
    assert.ok(!JSON.stringify(review).includes('"top"'))
    const feed = '/social/reviews?feed=following'
    assert.deepEqual((await bob(feed)).reviews, [])
    await bob('/social/people/bob', { follow: true }, 400, 'PUT')
    await bob('/social/people/alice', { follow: true }, 204, 'PUT')
    assert.equal((await alice('/social/people?list=followers')).people[0].username, 'bob')
    assert.equal((await bob('/social/people?list=following')).people[0].username, 'alice')
    assert.equal((await bob(feed)).reviews.length, 1)
    const post = '/social/reviews/' + review.id
    await guest(post, { type: 'like' }, 401)
    await bob(post, { type: 'like' }, 204)
    await bob(post, { type: 'like' }, 204)
    await bob(post, { type: 'reply', text: 'Agreed!' }, 204)
    const [updated] = (await alice('/social/reviews')).reviews
    assert.equal(updated.likes, 1)
    assert.equal(updated.replies[0].user, 'bob')
    assert.equal((await guest('/social/people/alice')).reviews, 1)
    const commentId = updated.replies[0].id
    const commentLike = { type: 'like', commentId }
    await guest(post, commentLike, 401)
    await guest(post, { type: 'reply', text: 'Hello' }, 401)
    await alice(post, { type: 'reply', text: '  ' }, 400)
    await alice(post, { type: 'delete', id: commentId }, 404)
    await alice(post, commentLike, 204)
    await alice(post, commentLike, 204)
    const read = async viewer => (await viewer('/social/reviews?author=alice')).reviews[0]
    const liked = await read(alice)
    assert.equal(liked.replies[0].likes, 1)
    assert.equal(liked.replies[0].liked, true)
    assert.equal(liked.liked, false)
    assert.equal((await read(bob)).liked, true)
    assert.equal((await read(guest)).replies[0].liked, false)
    await alice(post, { type: 'unlike', commentId }, 204)
    assert.equal((await read(guest)).replies[0].likes, 0)
    await bob(post, { type: 'delete', id: commentId }, 204)
    await alice(post, commentLike, 404)
    assert.deepEqual((await read(bob)).replies, [])
    await bob(post, { type: 'unlike' }, 204)
    assert.equal((await read(guest)).likes, 0)
    await bob(post, { type: 'like' }, 204)
    await bob(post, { type: 'reply', text: 'Encore!' }, 204)
    await edit(entry)
    await bob(post, { type: 'like' }, 404)
    assert.deepEqual((await guest('/social/reviews')).reviews, [])
    await edit(share)
    const [again] = (await bob(feed)).reviews
    assert.deepEqual(again.replies, [])
    assert.equal(again.likes, 0)
    await bob('/social/people/alice', { follow: false }, 204, 'PUT')
    assert.deepEqual((await bob(feed)).reviews, [])
    await edit(null)
    assert.deepEqual((await guest('/social/reviews')).reviews, [])
    assert.equal((await alice()).entries[42], 'watched')
  })

  await t.test('spoiler flags persist on reviews and comments without changing privacy or reaction ownership', async () => {
    const share = { ...entry, review: 'The final reveal', public: true, spoiler: true }
    await edit({ ...share, spoiler: 'yes' }, 400)
    await edit({ ...share, review: '', public: false }, 400)
    await edit(share)
    const read = async () => (await guest('/social/reviews?movie=42')).reviews[0]
    const post = '/social/reviews/' + (await read()).id
    assert.equal((await alice()).journal[42].spoiler, true)
    assert.equal((await read()).spoiler, true)
    await bob(post, { type: 'reply', text: 'No', spoiler: 1 }, 400)
    await bob(post, { type: 'reply', text: 'x'.repeat(501) }, 400)
    await Promise.all([
      bob(post, { type: 'reply', text: 'Two lines\n🔥', spoiler: true }, 204),
      alice(post, { type: 'reply', text: 'Another comment' }, 204),
    ])
    await edit({ ...share, spoiler: false })
    const result = await read()
    assert.equal(result.spoiler, false)
    assert.equal(result.replies.length, 2)
    assert.ok(result.replies.some(item => item.spoiler && item.user === 'bob' && item.text === 'Two lines\n🔥'))
    assert.ok(result.replies.some(item => !item.spoiler && item.user === 'alice'))
    await edit({ ...share, public: false })
    assert.equal(await read(), undefined)
    await edit(share)
    assert.deepEqual((await read()).replies, [])
    await edit(null)
  })

  await t.test('only members can read and change a shared watchlist and chat', async () => {
    const { code } = await alice('/social/groups', { name: 'Friends' }, 201)
    const path = '/social/groups/' + code
    await guest(path, { type: 'join' }, 401)
    await bob(path, undefined, 404)
    await bob(path, { type: 'add', movie: 42 }, 404)
    assert.deepEqual(await bob('/social/groups'), [])
    await bob(path, { type: 'join' }, 204)
    await Promise.all([alice(path, { type: 'add', movie: 42 }, 204), bob(path, { type: 'chat', text: 'Friday?' }, 204)])
    assert.deepEqual((await bob(path)).movies, [42])
    assert.equal((await alice(path)).messages[0].text, 'Friday?')
    await bob(path, { type: 'remove', movie: 42 }, 204)
    assert.deepEqual((await alice(path)).movies, [])
    await bob(path, { type: 'leave' }, 204)
    await bob(path, undefined, 404)
    await bob(path, { type: 'chat', text: 'Hi' }, 404)
    await alice(path, { type: 'leave' }, 204)
    await bob(path, { type: 'join' }, 404)
  })

  await t.test('sign-out restores the separate guest library and revokes the session', async () => {
    const count = () => db.collection('sessions').countDocuments({ username: 'alice' })
    const before = await count()
    await alice('/social/logout', {}, 204)
    assert.equal(await count(), before - 1)
    assert.deepEqual((await alice()).entries, {})
    await alice('/42', { status: 'watchlist' }, 200, 'PATCH')
    await alice(login, credentials, 204)
    assert.equal((await alice()).entries[42], 'watched')
    await alice('/social/logout', {}, 204)
    assert.equal((await alice()).entries[42], 'watchlist')
  })

  await t.test('an expired session cannot silently write account changes to a guest library', async () => {
    const first = await fetch(url)
    const guestCookie = first.headers.get('set-cookie').split(';')[0]
    const response = await fetch(url + login, {
      method: 'POST', headers: { cookie: guestCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    })
    assert.equal(response.status, 204)
    const session = response.headers.getSetCookie().find(item => item.startsWith('session=')).split(';')[0]
    const headers = { cookie: guestCookie + '; ' + session, 'X-Tracker-User': 'alice', 'Content-Type': 'application/json' }
    assert.equal((await fetch(url, { headers })).status, 200)
    await db.collection('sessions').updateMany({ username: 'alice' }, { $set: { expiresAt: new Date(0) } })
    for (const path of ['/42', '/nights']) {
      const result = await fetch(url + path, {
        headers, method: path === '/42' ? 'PATCH' : 'POST',
        body: JSON.stringify(path === '/42' ? { status: 'watched' } : { name: 'Alice', favorites: [42] }),
      })
      assert.equal(result.status, 401)
    }
    const guest = await (await fetch(url, { headers: { cookie: guestCookie } })).json()
    assert.deepEqual(guest.entries, {})
    assert.equal(guest.account, undefined)
  })
})
