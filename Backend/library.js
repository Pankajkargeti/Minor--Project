import { createHash, randomBytes } from 'node:crypto'
import express from 'express'
import { z } from 'zod'
import { imdbPattern } from './cinemeta.js'
import { createAccounts } from './accounts.js'
import { createSocial } from './social.js'
import { createNights } from './nights.js'

const movieId = z.union([z.int().positive(), z.string().regex(imdbPattern)])
const genres = z.array(z.string().trim().min(1).max(100)).max(100)
const names = z.array(z.string().max(500)).max(300)
const snapshot = z.object({
  id: movieId,
  imdbId: z.string().regex(imdbPattern).nullish(),
  title: z.string().trim().min(1).max(1000),
  genres,
  year: z.union([z.int(), z.string().max(50)]).nullish(),
  language: z.string().regex(/^[a-z]{2,3}$/).optional(),
  runtime: z.int().nonnegative().nullish(),
  rating: z.number().min(0).max(10).nullish(),
  votes: z.int().nonnegative().nullish(),
  ratingSource: z.enum(['IMDb', 'TMDB']).optional(),
  overview: z.string().max(20000).optional(),
  director: names.optional(),
  cast: names.optional(),
  writer: names.optional(),
  country: z.string().max(2000).optional(),
  awards: z.string().max(2000).optional(),
  release_date: z.string().max(30).nullish(),
  trailer: z.string().regex(/^[\w-]{11}$/).optional(),
})
const status = z.enum(['watchlist', 'watched'])
const journal = z.strictObject({
  rating: z.int().min(1).max(10).nullable(),
  review: z.string().max(2000).trim(),
  genres: genres.nullable(),
}).refine(item => item.rating || item.review || item.genres !== null)

const change = z.strictObject({
  movie: snapshot.optional(),
  status: status.nullable().optional(),
  journal: journal.safeExtend({
    public: z.boolean().optional(),
    spoiler: z.boolean().optional(),
  }).refine(item => item.review || !item.spoiler).nullable().optional(),
}).refine(item => item.status !== undefined || item.journal !== undefined)

const legacy = z.array(z.strictObject({
  id: movieId,
  movie: snapshot.optional(),
  status: status.optional(),
  journal: journal.safeExtend({ updatedAt: z.int().min(0).max(8640000000000000) }).optional(),
}).refine(item => item.status || item.journal)).min(1).max(100)

function identify(req, res, next) {
  res.set('Cache-Control', 'no-store')
  let token = req.headers.cookie?.match(/(?:^|;\s*)tracker=([a-f0-9]{64})(?:;|$)/)?.[1]
  if (!token) {
    if (req.method !== 'GET') return res.status(401).json({ error: 'Enable cookies and reload your library.' })
    token = randomBytes(32).toString('hex')
  }
  res.cookie('tracker', token, {
    httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/api/library', maxAge: 365 * 86400000,
  })
  res.locals.owner = createHash('sha256').update(token).digest('hex')
  next()
}

export function createLibrary(collection, movies, rooms, db) {
  const router = express.Router()
  const catalog = new Map(movies.map(movie => [movie.id, movie]))

  function resolveMovie(id, movie) {
    if (movie && movie.id !== id) return
    if (typeof id === 'string') {
      if (movie && (!movie.imdbId || movie.imdbId === id)) return { ...movie, imdbId: id }
      return
    }
    const original = catalog.get(id)
    if (!original) return
    if (movie) return { ...movie, imdbId: original.imdbId }
    const { keywords, ...film } = original
    return { ...film, year: film.release_date?.slice(0, 4) }
  }

  router.use(identify, express.json({ limit: '2mb' }))
  if (db) {
    router.use(createAccounts(db, collection))
    router.use('/social', createSocial(db, collection, movies))
  }
  if (rooms) router.use('/nights', createNights(rooms, collection, movies))
  router.get('/', async (req, res) => {
    const entries = {}, journal = {}, details = {}
    for await (const row of collection.find({ owner: res.locals.owner })) {
      if (row.status) entries[row.movieId] = row.status
      if (row.journal) journal[row.movieId] = row.journal
      details[row.movieId] = row.movie
    }
    res.json({ entries, journal, details, account: res.locals.account })
  })

  // Replaying a batch after an interruption must never undo newer edits.
  router.post('/import', async (req, res) => {
    const batch = legacy.safeParse(req.body)
    if (!batch.success) return res.status(400).json({ error: 'Invalid saved library.' })
    const writes = []
    for (const { id, movie, ...fields } of batch.data) {
      const film = resolveMovie(id, movie) ?? resolveMovie(id)
      if (!film) return res.status(400).json({ error: 'Missing saved movie details.' })
      writes.push({ updateOne: {
        filter: { owner: res.locals.owner, movieId: id },
        update: { $setOnInsert: { movie: film, ...fields } },
        upsert: true,
      } })
    }
    await collection.bulkWrite(writes)
    res.sendStatus(204)
  })

  router.param('id', (req, res, next, id) => {
    const key = /^[1-9]\d*$/.test(id) ? Number(id) : id
    if (!movieId.safeParse(key).success) return res.status(400).json({ error: 'Invalid movie ID.' })
    res.locals.filter = { owner: res.locals.owner, movieId: key }
    next()
  })

  router.patch('/:id', async (req, res) => {
    const parsed = change.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid movie status, journal or details.' })
    const { filter } = res.locals
    const { movie, status, journal } = parsed.data
    if (journal?.public && (!res.locals.user || !journal.review)) {
      return res.status(400).json({ error: 'Sign in and write a review before sharing.' })
    }
    const film = resolveMovie(filter.movieId, movie)
    const adding = Boolean(status || journal)
    if (!film && (adding || movie)) return res.status(400).json({ error: 'Unknown or mismatched movie.' })

    // Only change fields sent by the caller. A journal edit must preserve the list and vice versa.
    const set = {}, unset = {}
    if (status) set.status = status
    if (status === null) unset.status = ''
    if (journal) set.journal = { ...journal, updatedAt: Date.now() }
    if (journal === null) unset.journal = ''
    if (journal !== undefined && !journal?.public) {
      unset.likes = ''
      unset.replies = ''
    }
    if (adding && movie) set.movie = film
    const update = { $set: set, $unset: unset }
    if (adding && !movie) update.$setOnInsert = { movie: film }
    const row = await collection.findOneAndUpdate(filter, update, { upsert: adding, returnDocument: 'after' })
    if (!row?.status && !row?.journal) {
      await collection.deleteOne({ ...filter, status: { $exists: false }, journal: { $exists: false } })
      return res.sendStatus(204)
    }
    res.json({ movie: row.movie, status: row.status, journal: row.journal })
  })

  router.delete('/:id', async (req, res) => {
    await collection.deleteOne(res.locals.filter)
    res.sendStatus(204)
  })

  router.use((error, req, res, next) => {
    if (error.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ error: 'Invalid library request.' })
    }
    console.error('Library database request failed', error.name, error.code)
    res.status(503).json({ error: 'Library unavailable. Please try again.' })
  })
  return router
}
