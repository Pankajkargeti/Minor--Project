export async function prepareCollections(db) {
  const library = db.collection('library')
  const rooms = db.collection('nights')
  const expiry = { expireAfterSeconds: 0 }
  await Promise.all([
    library.createIndex({ owner: 1, movieId: 1 }, { unique: true }),
    library.createIndex({ 'journal.public': 1, 'journal.updatedAt': -1 }),
    library.createIndex({ movieId: 1, 'journal.updatedAt': -1, _id: -1 }, { partialFilterExpression: { 'journal.public': true } }),
    rooms.createIndex({ expiresAt: 1 }, expiry),
    db.collection('sessions').createIndex({ expiresAt: 1 }, expiry),
    db.collection('authAttempts').createIndex({ expiresAt: 1 }, expiry),
    db.collection('users').createIndex({ following: 1 }),
    db.collection('groups').createIndex({ members: 1 }),
  ])
  return { db, library, rooms }
}
