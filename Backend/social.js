import { randomBytes } from 'node:crypto'
import express from 'express'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { accountOwner } from './accounts.js'
import picks from './picks.json' with { type: 'json' }

const publicFields = { 'profile.name': 1, 'profile.avatar': 1, 'profile.cover': 1 }
const handle = /^[a-z0-9_]{2,24}$/
const message = z.string().trim().min(1).max(500)
const shared = { 'journal.public': true }
const offset = value => Math.max(0, Math.min(2147483647, Number.parseInt(value, 10) || 0))
const groupAction = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('join') }),
  z.strictObject({ type: z.literal('leave') }),
  z.strictObject({ type: z.literal('chat'), text: message }),
  z.strictObject({ type: z.enum(['add', 'remove']), movie: z.union([z.string(), z.int()]) }),
])

function reactions(likes = [], viewer) {
  return { likes: likes.length, liked: !!viewer && likes.includes(viewer) }
}

function person({ _id, profile }, following) {
  // Keep uploaded photos out of feed JSON, especially for multiple posts by the same author.
  const avatar = profile.avatar.startsWith('data:') ? '/api/library/social/avatars/' + _id : profile.avatar
  return { username: _id, name: profile.name, cover: profile.cover, avatar, followed: following.includes(_id) }
}

export function createSocial(db, library, movies) {
  const router = express.Router()
  const users = db.collection('users')
  const groups = db.collection('groups')
  const titles = new Set([...movies.map(m => m.id), ...picks.map(m => m.imdbId)])
  async function following(username) {
    if (!username) return []
    return (await users.findOne({ _id: username }, { projection: { following: 1 } })).following
  }

  router.get('/avatars/:name', async (req, res) => {
    const user = await users.findOne({ _id: req.params.name }, { projection: { 'profile.avatar': 1 } })
    const avatar = user?.profile.avatar
    if (!avatar?.startsWith('data:image/jpeg;base64,')) return res.sendStatus(404)
    res.set('X-Content-Type-Options', 'nosniff').type('jpg').send(Buffer.from(avatar.split(',')[1], 'base64'))
  })

  router.get('/reviews', async (req, res) => {
    const { user } = res.locals
    const { author, movie, feed } = req.query
    const filter = { ...shared }
    const follows = await following(user)
    if (feed === 'following') filter.owner = { $in: follows.map(accountOwner) }
    if (typeof author === 'string') filter.owner = accountOwner(author)
    if (typeof movie === 'string') filter.movieId = /^\d+$/.test(movie) ? Number(movie) : movie
    const limit = Math.max(1, Math.min(12, Number.parseInt(req.query.limit, 10) || 12))
    const rows = await library.find(filter, { projection: {
      owner: 1, 'movie.id': 1, 'movie.imdbId': 1, 'movie.title': 1, 'movie.year': 1, 'movie.genres': 1,
      'journal.review': 1, 'journal.rating': 1, 'journal.updatedAt': 1,
      'journal.spoiler': 1, likes: 1, replies: 1,
    } }).sort({ 'journal.updatedAt': -1, _id: -1 }).skip(offset(req.query.offset)).limit(limit + 1).toArray()
    const authors = await users.find({ _id: { $in: rows.map(row => row.owner.slice(5)) } },
      { projection: publicFields }).toArray()
    const byOwner = new Map(authors.map(a => [accountOwner(a._id), person(a, follows)]))
    res.json({ more: rows.length > limit, reviews: rows.slice(0, limit).map(row => ({
      id: row._id, author: byOwner.get(row.owner), movie: row.movie, ...row.journal,
      ...reactions(row.likes, user),
      replies: (row.replies ?? []).map(({ id, user: author, text, at, likes, spoiler }) => ({
        id, user: author, text, at, spoiler, ...reactions(likes, user),
      })),
    })) })
  })

  router.get('/people', async (req, res) => {
    const { user } = res.locals
    const follows = await following(user)
    const { q, list } = req.query
    if (!user && (list === 'following' || list === 'followers')) {
      return res.status(401).json({ error: 'Sign in to see your connections.' })
    }
    const filter = { _id: { $ne: user ?? null } }
    if (list === 'following') filter._id.$in = follows
    if (list === 'followers') filter.following = user
    if (list === 'suggested') filter._id.$nin = follows
    if (q) {
      if (typeof q !== 'string' || !/^[a-z0-9_]{1,24}$/i.test(q)) return res.json({ more: false, people: [] })
      filter._id.$regex = '^' + q.toLowerCase()
    }
    const rows = await users.find(filter, { projection: publicFields }).sort({ createdAt: -1, _id: 1 })
      .skip(offset(req.query.offset)).limit(list === 'suggested' ? 4 : 25).toArray()
    res.json({ more: rows.length > 24, people: rows.slice(0, 24).map(row => person(row, follows)) })
  })

  router.get('/people/:name', async (req, res) => {
    const name = req.params.name.toLowerCase()
    const row = await users.findOne({ _id: name }, { projection: publicFields })
    if (!row) return res.status(404).json({ error: 'No such movie fan.' })
    const [mine, theirs, followers, reviews] = await Promise.all([
      following(res.locals.user), following(name), users.countDocuments({ following: name }),
      library.countDocuments({ owner: accountOwner(name), ...shared }),
    ])
    res.json({ ...person(row, mine), followers, following: theirs.length, reviews })
  })

  router.use((req, res, next) => {
    if (!res.locals.user) return res.status(401).json({ error: 'Sign in to continue.' })
    next()
  })

  router.post('/reviews/:id', async (req, res) => {
    const { user } = res.locals
    const commentId = z.string().regex(/^[a-f0-9]{24}$/)
    const input = z.discriminatedUnion('type', [
      z.strictObject({ type: z.enum(['like', 'unlike']), commentId: commentId.optional() }),
      z.strictObject({ type: z.literal('reply'), text: message, spoiler: z.boolean().optional() }),
      z.strictObject({ type: z.literal('delete'), id: commentId }),
    ]).safeParse(req.body)
    if (!input.success || !ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Invalid reaction.' })
    const { type, text, id, spoiler } = input.data
    const filter = { _id: new ObjectId(req.params.id), ...shared }
    // Match the embedded comment atomically, including for likes racing a deletion.
    if (input.data.commentId) filter['replies.id'] = input.data.commentId
    if (type === 'delete') filter.replies = { $elemMatch: { id, user } }
    const likes = input.data.commentId ? 'replies.$.likes' : 'likes'
    const update = {
      like: { $addToSet: { [likes]: user } },
      unlike: { $pull: { [likes]: user } },
      reply: { $push: { replies: { id: randomBytes(12).toString('hex'), user, text, at: Date.now(), spoiler: !!spoiler } } },
      delete: { $pull: { replies: { id, user } } },
    }
    if (type === 'reply') filter['replies.49'] = { $exists: false }
    const result = await library.updateOne(filter, update[type])
    if (!result.matchedCount) return res.status(404).json({ error: 'Review unavailable or discussion full.' })
    res.sendStatus(204)
  })

  router.put('/people/:name', async (req, res) => {
    const { user } = res.locals
    const name = req.params.name
    if (!handle.test(name) || name === user || typeof req.body?.follow !== 'boolean' ||
      !await users.findOne({ _id: name }, { projection: { _id: 1 } })) {
      return res.status(400).json({ error: 'Choose another movie fan.' })
    }
    await users.updateOne({ _id: user }, { [req.body.follow ? '$addToSet' : '$pull']: { following: name } })
    res.sendStatus(204)
  })

  router.get('/groups', async (req, res) => {
    const rows = await groups.find({ members: res.locals.user },
      { projection: { messages: 0 } }).sort({ updatedAt: -1 }).toArray()
    res.json(rows)
  })

  router.post('/groups', async (req, res) => {
    const name = z.string().trim().min(1).max(48).safeParse(req.body?.name)
    if (!name.success) return res.status(400).json({ error: 'Choose a group name up to 48 characters.' })
    const _id = randomBytes(8).toString('hex')
    await groups.insertOne({ _id, name: name.data, members: [res.locals.user], movies: [], messages: [], updatedAt: Date.now() })
    res.status(201).json({ code: _id })
  })

  router.get('/groups/:code', async (req, res) => {
    const group = await groups.findOne({ _id: req.params.code, members: res.locals.user })
    if (!group) return res.status(404).json({ error: 'Join with a valid group invite.' })
    res.json(group)
  })

  router.post('/groups/:code', async (req, res) => {
    const input = groupAction.safeParse(req.body)
    if (!input.success) return res.status(400).json({ error: 'Check your group request.' })
    const { user } = res.locals
    const { type, text, movie } = input.data
    const filter = { _id: req.params.code, members: user }
    const update = { $set: { updatedAt: Date.now() } }
    if (type === 'join') {
      delete filter.members
      filter['members.49'] = { $exists: false }
      update.$addToSet = { members: user }
    } else if (type === 'leave') {
      update.$pull = { members: user }
    } else if (type === 'chat') {
      update.$push = { messages: { $each: [{ user, text, at: Date.now() }], $slice: -100 } }
    } else {
      if (!titles.has(movie)) return res.status(400).json({ error: 'Choose a catalog movie.' })
      update[type === 'add' ? '$addToSet' : '$pull'] = { movies: movie }
    }
    const result = await groups.updateOne(filter, update)
    if (!result.matchedCount) return res.status(404).json({ error: 'Group unavailable or full. Check the invite code.' })
    if (type === 'leave') await groups.deleteOne({ _id: filter._id, members: [] })
    res.sendStatus(204)
  })
  return router
}
