import { randomBytes } from 'node:crypto'
import express from 'express'
import { z } from 'zod'
import picks from './picks.json' with { type: 'json' }
import { createMatcher } from './match.js'

const lifetime = 24 * 60 * 60 * 1000
const member = z.strictObject({
  name: z.string().trim().min(1).max(32),
  favorites: z.array(z.union([z.int().positive(), z.string().regex(/^tt\d{7,10}$/)])).min(1).max(4),
})
const action = z.discriminatedUnion('type', [
  member.extend({ type: z.literal('join') }),
  z.strictObject({ type: z.literal('start'), minutes: z.union([z.literal(0), z.literal(90), z.literal(120), z.literal(150)]) }),
  z.strictObject({ type: z.literal('vote'), round: z.int(), votes: z.array(z.enum(['love', 'yes', 'pass'])).min(1).max(5) }),
  z.strictObject({ type: z.literal('lobby') }),
  z.strictObject({ type: z.literal('remove'), index: z.int().min(1).max(7) }),
])

export function winners(members, films) {
  if (!members.every(m => m.votes)) return null
  return films.flatMap(({ id }, index) => {
    const votes = members.map(m => m.votes[index])
    if (votes.includes('pass')) return []
    return [{ id, loves: votes.filter(v => v === 'love').length }]
  }).sort((a, b) => b.loves - a.loves)
}

// Never serialize the stored document. Even the host gets no individual votes.
function present(room, owner) {
  const me = room.members.findIndex(m => m.owner === owner)
  const info = { code: room._id, me, count: room.members.length, phase: room.phase }
  if (me < 0) return info
  return { ...info, round: room.round, minutes: room.minutes, films: room.films,
    members: room.members.map(({ name, favorites, votes }) => ({ name, favorites, ready: !!votes })),
    results: room.phase === 'results' ? winners(room.members, room.films) : null }
}

export function createNights(rooms, library, movies) {
  const router = express.Router()
  const matcher = createMatcher(movies, picks)
  function valid(ids) {
    return ids.every(matcher.has) && new Set(ids).size === ids.length
  }

  router.post('/', async (req, res) => {
    const input = member.safeParse(req.body)
    if (!input.success || !valid(input.data.favorites)) return res.status(400).json({ error: 'Choose a name and 1–4 different favorites.' })
    const { owner } = res.locals
    const room = { _id: randomBytes(5).toString('hex').toUpperCase(), expiresAt: new Date(Date.now() + lifetime),
      phase: 'lobby', round: 0, revision: 0, minutes: 0, members: [{ ...input.data, owner }], films: [], previous: [] }
    await rooms.insertOne(room)
    res.status(201).json(present(room, owner))
  })

  router.route('/:code').all(async (req, res, next) => {
    const code = req.params.code.toUpperCase()
    const room = /^[A-F0-9]{10}$/.test(code) && await rooms.findOne({ _id: code, expiresAt: { $gt: new Date() } })
    if (!room) return res.status(404).json({ error: 'Room not found. Check the code or start a new night. Rooms expire after 24 hours.' })
    res.locals.room = room
    next()
  }).get((req, res) => res.json(present(res.locals.room, res.locals.owner)))
    .post(async (req, res) => {
      const parsed = action.safeParse(req.body)
      const fail = error => res.status(400).json({ error })
      if (!parsed.success) return fail('Check your selections and try again.')
      const data = parsed.data
      const { room, owner } = res.locals
      const me = room.members.findIndex(m => m.owner === owner)
      if (data.type === 'join') {
        if (me >= 0) return res.json(present(room, owner))
        if (room.phase !== 'lobby' || room.members.length >= 8) return fail('This room isn’t accepting new players.')
        if (!valid(data.favorites)) return fail('Choose 1–4 different catalog favorites.')
        room.members.push({ owner, name: data.name, favorites: data.favorites })
      } else if (data.type === 'vote') {
        if (me < 0 || room.phase !== 'voting' || room.round !== data.round || room.members[me].votes ||
          data.votes.length !== room.films.length) return fail('This ballot is no longer open.')
        room.members[me].votes = data.votes
        if (room.members.every(m => m.votes)) room.phase = 'results'
      } else {
        if (me !== 0) return res.status(403).json({ error: 'Only the host can do that.' })
        if (data.type === 'remove') {
          if (room.phase !== 'lobby' || !room.members[data.index]) return fail('Player unavailable.')
          room.members.splice(data.index, 1)
        } else if (data.type === 'lobby') {
          room.phase = 'lobby'
          room.films = []
          for (const m of room.members) delete m.votes
        } else {
          if (room.phase === 'voting' || room.members.length < 2) return fail('Wait for at least two players in the lobby.')
          const seen = await library.distinct('movieId', {
            owner: { $in: room.members.map(m => m.owner) },
            $or: [{ status: 'watched' }, { 'journal.rating': { $gt: 0 } }],
          })
          const films = matcher.shortlist(room.members.map(m => m.favorites), [...seen, ...room.previous], data.minutes)
          if (!films.length) return fail('No fresh matches. Try a longer runtime or different favorites.')
          room.phase = 'voting'
          room.round++
          room.minutes = data.minutes
          room.films = films
          room.previous.push(...films.map(film => film.id))
          for (const m of room.members) delete m.votes
        }
      }
      // One atomic replacement per turn. A concurrent join or ballot must
      // never overwrite a completed vote or revive an old round.
      const revision = room.revision++
      const result = await rooms.replaceOne({ _id: room._id, revision }, room)
      if (!result.matchedCount) return res.status(409).json({ error: 'The room changed. Try again.' })
      res.json(present(room, owner))
    })
  return router
}
