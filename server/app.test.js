import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GridFSBucket, MongoClient } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { createApp } from './app.js'

let db, client, server, base, uploads

before(async () => {
  db = await MongoMemoryServer.create()
  client = new MongoClient(db.getUri())
  uploads = await mkdtemp(join(tmpdir(), 'formview-'))
  server = createApp(client.db().collection('settings'), uploads).listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  base = 'http://127.0.0.1:' + server.address().port
})

after(async () => {
  server?.close()
  await client?.close()
  await db?.stop()
  if (uploads) await rm(uploads, { recursive: true })
})

function upload(name, data) {
  const body = new FormData()
  body.append('model', new Blob([data]), name)
  return fetch(base + '/api/models', { method: 'POST', body })
}

function save(settings) {
  return fetch(base + '/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  })
}

test('a GLB is served unchanged from a unique URL', async () => {
  const model = await readFile('client/public/chair.glb')
  const response = await upload('chair.glb', model)
  assert.equal(response.status, 201)
  const { url } = await response.json()
  assert.match(url, /^\/uploads\/[a-f0-9-]+\.glb$/)
  const file = await fetch(base + url)
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), model)
})

test('accepts embedded glTF and rejects missing files and malformed uploads', async () => {
  const triangle = {
    asset: { version: '2.0' },
    buffers: [{ byteLength: 36, uri: 'data:application/octet-stream;base64,AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAA' }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    nodes: [{ mesh: 0 }], scenes: [{ nodes: [0] }], scene: 0,
  }
  assert.equal((await upload('triangle.gltf', JSON.stringify(triangle))).status, 201)
  triangle.buffers[0].uri = 'missing.bin'
  assert.equal((await upload('external.gltf', JSON.stringify(triangle))).status, 400)
  assert.equal((await upload('broken.glb', 'bad data')).status, 400)
  assert.equal((await upload('wrong.txt', '{}')).status, 400)
})

test('oversized uploads fail before a file is saved', async () => {
  const result = await upload('large.glb', Buffer.alloc(25 * 1024 * 1024 + 1))
  assert.equal(result.status, 413)
})

test('MongoDB returns the latest settings first with a server timestamp', async () => {
  const view = { background: '#aa55ff', wireframe: true }
  assert.equal((await save(view)).status, 201)
  const saved = await save({ ...view, wireframe: false, timestamp: 'yesterday' })
  const views = await (await fetch(base + '/api/settings')).json()
  assert.deepEqual(views[0], await saved.json())
  assert.ok(Date.parse(views[0].timestamp))
  assert.equal(views[0].wireframe, false)
  assert.equal(views[1].background, view.background)
})

test('rejects invalid colors and types', async () => {
  assert.equal((await save({ background: 'red', wireframe: true })).status, 400)
  assert.equal((await save({ background: '#aa55ff', wireframe: 'yes' })).status, 400)
})

test('hosted uploads stream from GridFS and visitors have separate histories', async t => {
  const bucket = new GridFSBucket(client.db(), { bucketName: 'models' })
  const hosted = createApp(client.db().collection('settings'), null, bucket).listen(0, '127.0.0.1')
  t.after(() => hosted.close())
  await new Promise(resolve => hosted.once('listening', resolve))
  const origin = 'http://127.0.0.1:' + hosted.address().port
  const model = await readFile('client/public/chair.glb')
  const form = new FormData()
  form.append('model', new Blob([model]), 'chair.glb')
  const uploaded = await fetch(origin + '/api/models', { method: 'POST', body: form })
  assert.equal(uploaded.status, 201)
  const { url } = await uploaded.json()
  const file = await fetch(origin + url)
  assert.equal(file.headers.get('content-type'), 'model/gltf-binary')
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), model)
  assert.equal((await fetch(origin + '/uploads/missing.glb')).status, 404)

  const endpoint = origin + '/api/settings'
  const saved = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, background: '#E6F3E9', wireframe: false }),
  })
  assert.equal(saved.status, 201)
  const cookie = saved.headers.get('set-cookie').split(';')[0]
  const history = await fetch(endpoint, { headers: { cookie } })
  assert.deepEqual(await history.json(), [await saved.json()])
  assert.deepEqual(await (await fetch(endpoint)).json(), [])
})
