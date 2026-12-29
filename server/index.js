import { mkdir } from 'node:fs/promises'
import { GridFSBucket, MongoClient } from 'mongodb'
import { createApp } from './app.js'

let uri = process.env.MONGODB_URI
let localDB

// Run a real MongoDB process with persistent files for local development.
if (!uri) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Set MONGODB_URI in production.')
  }
  const { MongoMemoryServer } = await import('mongodb-memory-server-core')
  const dbPath = process.env.DATA_DIR || 'data'
  await mkdir(dbPath, { recursive: true })
  localDB = await MongoMemoryServer.create({ instance: { dbPath } })
  uri = localDB.getUri('formview')
}

const client = new MongoClient(uri)
await client.connect()
const db = client.db()
const settings = db.collection('settings')
const production = process.env.NODE_ENV === 'production'
await settings.createIndex(production ? { viewer: 1, timestamp: -1 } : { timestamp: -1 })

// Render's free filesystem is temporary. Keep uploaded models in Atlas there.
const bucket = production ? new GridFSBucket(db, { bucketName: 'models' }) : null
const app = createApp(settings, process.env.UPLOAD_DIR || 'uploads', bucket)
const port = Number(process.env.PORT || 4000)
const host = production ? '0.0.0.0' : '127.0.0.1'
const server = app.listen(port, host, () => console.log(`Formview API ready on port ${port}`))

async function shutdown() {
  server.close()
  await client.close()
  await localDB?.stop({ doCleanup: false })
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
