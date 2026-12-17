import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import express from 'express'
import { z } from 'zod'
import { avatars, covers } from '../frontend/src/appearance.js'

const derive = promisify(scrypt)
const digest = token => createHash('sha256').update(token).digest('hex')
const lifetime = 30 * 86400000
const cookie = req => ({ httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/api/library' })
const credentials = z.strictObject({
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{2,24}$/).toLowerCase(),
  password: z.string().min(6).max(128),
})
const profile = z.strictObject({
  name: z.string().trim().min(1).max(32),
  avatar: z.union([z.enum(Object.values(avatars)), z.string().max(150000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/)]),
  cover: z.enum(Object.values(covers)),
  top: z.array(z.union([z.int().positive(), z.string().regex(/^tt\d{7,10}$/)])).max(4).optional(),
  preferredLanguages: z.array(z.string().regex(/^[a-z]{2,3}$/).refine(code => code !== 'xx'))
    .max(64).refine(codes => new Set(codes).size === codes.length).optional(),
})
const passwordKey = (password, salt) => derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
export const accountOwner = username => 'user:' + username

export function createAccounts(db, library) {
  const users = db.collection('users')
  const sessions = db.collection('sessions')
  const attempts = db.collection('authAttempts')
  const router = express.Router()

  router.use(async (req, res, next) => {
    const token = req.headers.cookie?.match(/(?:^|;\s*)session=([a-f0-9]{64})(?:;|$)/)?.[1]
    if (token) {
      const session = await sessions.findOne({ _id: digest(token), expiresAt: { $gt: new Date() } })
      if (session) {
        res.locals.session = session._id
        res.locals.user = session.username
        res.locals.owner = accountOwner(session.username)
      }
    }
    const expected = req.get('X-Tracker-User')
    if (expected && expected !== (res.locals.user || 'guest:')) {
      return res.status(401).json({ error: 'Your account changed. Reload the page.' })
    }
    next()
  })

  router.post(['/social/signup', '/social/login'], async (req, res) => {
    if (res.locals.user) return res.status(409).json({ error: 'Sign out before switching accounts.' })
    const input = credentials.safeParse(req.body)
    if (!input.success) return res.status(400).json({ error: 'Use 2–24 letters, numbers or underscores and a password of 6–128 characters.' })
    const { username, password } = input.data
    const signup = req.path === '/social/signup'
    const window = 5 * 60000
    const limit = await attempts.findOneAndUpdate({ _id: digest(req.ip + ':' + Math.floor(Date.now() / window)) },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + window) } },
      { upsert: true, returnDocument: 'after' })
    if (limit.count > 30) return res.status(429).json({ error: 'Too many attempts. Try again in five minutes.' })

    const user = !signup && await users.findOne({ _id: username })
    const salt = user?.salt ?? randomBytes(16).toString('hex')
    const key = await passwordKey(password, salt)
    if (signup) {
      const avatar = Object.values(avatars)[randomBytes(1)[0] % Object.keys(avatars).length]
      try {
        await users.insertOne({ _id: username, salt, hash: key.toString('hex'), following: [], createdAt: new Date(),
          profile: { name: username, avatar, cover: covers.Interstellar } })
      } catch (error) {
        if (error.code === 11000) return res.status(409).json({ error: 'That username is taken.' })
        throw error
      }
      // The guest cookie must never grant access to an account after sign-out.
      await library.updateMany({ owner: res.locals.owner }, { $set: { owner: accountOwner(username) } })
    } else if (!user || !timingSafeEqual(key, Buffer.from(user.hash, 'hex'))) {
      return res.status(401).json({ error: 'Incorrect username or password.' })
    }
    const token = randomBytes(32).toString('hex')
    await sessions.insertOne({ _id: digest(token), username, expiresAt: new Date(Date.now() + lifetime) })
    res.cookie('session', token, { ...cookie(req), maxAge: lifetime }).sendStatus(204)
  })

  router.post('/social/logout', async (req, res) => {
    if (res.locals.session) await sessions.deleteOne({ _id: res.locals.session })
    res.clearCookie('session', cookie(req)).sendStatus(204)
  })

  router.put('/social/profile', async (req, res) => {
    if (!res.locals.user) return res.status(401).json({ error: 'Sign in to edit this profile.' })
    const input = profile.safeParse(req.body)
    if (!input.success) return res.status(400).json({ error: 'Check your profile details.' })
    await users.updateOne({ _id: res.locals.user }, { $set: { profile: input.data } })
    res.sendStatus(204)
  })

  router.get('/', async (req, res, next) => {
    if (res.locals.user) {
      const user = await users.findOne({ _id: res.locals.user }, { projection: { profile: 1 } })
      res.locals.account = { username: user._id, profile: user.profile }
    }
    next()
  })
  return router
}
