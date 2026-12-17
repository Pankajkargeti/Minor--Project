import { prepareCollections } from './collections.js'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { MongoClient } from 'mongodb'

export async function openDatabase({ uri, port, dbPath = fileURLToPath(new URL('../data/mongodb', import.meta.url)) } = {}) {
  let local
  if (!uri) {
    // Run a real mongod on loopback with a persistent WiredTiger directory.
    const { MongoMemoryServer } = await import('mongodb-memory-server-core')
    await mkdir(dbPath, { recursive: true, mode: 0o700 })
    local = await MongoMemoryServer.create({
      instance: { dbPath, port, portGeneration: !port, storageEngine: 'wiredTiger', ip: '127.0.0.1' },
    })
    uri = local.getUri('movie_tracker')
  }

  let client
  async function close() {
    try {
      await client?.close()
    } finally {
      await local?.stop({ doCleanup: false })
    }
  }
  try {
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
    return { ...await prepareCollections(client.db()), close }
  } catch (error) {
    await close()
    throw error
  }
}
