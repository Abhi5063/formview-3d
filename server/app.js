import express from 'express'
import multer from 'multer'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import path from 'node:path'
import { checkModel, readSettings } from './validation.js'

const upload = multer({ limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 0 } })

// Separate visitors' histories on the public demo without asking them to sign up.
function identifyViewer(req, res, next) {
  const cookie = req.headers.cookie?.match(/(?:^|;\s*)viewer=([0-9a-f-]{36})(?:;|$)/)
  req.viewer = cookie?.[1] || randomUUID()
  if (!cookie) {
    res.cookie('viewer', req.viewer, {
      httpOnly: true, sameSite: 'lax', secure: true, maxAge: 30 * 86400000,
    })
  }
  res.set('Cache-Control', 'private, no-store')
  next()
}

export function createApp(settings, uploadDir, bucket = null) {
  const app = express()
  app.use(express.json({ limit: '8kb' }))
  app.use('/uploads', (req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Content-Security-Policy', "default-src 'none'")
    next()
  })

  if (bucket) {
    app.use('/api/settings', identifyViewer)
    app.get('/uploads/:filename', async (req, res) => {
      const file = await bucket.find({ filename: req.params.filename }).limit(1).next()
      if (!file) return res.sendStatus(404)
      res.type(file.filename.endsWith('.glb') ? 'model/gltf-binary' : 'model/gltf+json')
      res.set('Content-Length', String(file.length))
      await pipeline(bucket.openDownloadStream(file._id), res)
    })
  } else {
    mkdirSync(uploadDir, { recursive: true })
    app.use('/uploads', express.static(uploadDir, { index: false }))
  }

  app.post('/api/models', upload.single('model'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Choose a model to upload.' })

    const { originalname, buffer } = req.file
    const extension = path.extname(originalname).toLowerCase()
    const error = checkModel(buffer, extension)
    if (error) return res.status(400).json({ error })

    const filename = randomUUID() + extension
    if (bucket) {
      await pipeline([buffer], bucket.openUploadStream(filename))
    } else {
      await writeFile(path.join(uploadDir, filename), buffer)
    }
    res.status(201).json({ url: '/uploads/' + filename, name: originalname })
  })

  app.post('/api/settings', async (req, res) => {
    const view = readSettings(req.body)
    if (!view) return res.status(400).json({ error: 'Invalid viewer settings.' })

    view.timestamp = new Date()
    // Wait for the journal write before the UI reports that saving succeeded.
    const document = req.viewer ? { ...view, viewer: req.viewer } : view
    const { insertedId } = await settings.insertOne(document, { writeConcern: { j: true } })
    res.status(201).json({ ...view, _id: insertedId })
  })

  app.get('/api/settings', async (req, res) => {
    const filter = req.viewer ? { viewer: req.viewer } : { viewer: { $exists: false } }
    const views = await settings.find(filter).project({ viewer: 0 }).sort({ timestamp: -1 }).limit(20).toArray()
    res.json(views)
  })

  app.use(express.static('client/dist'))
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Choose a model under 25 MB.' })
    }
    if (error instanceof multer.MulterError || error.status === 400) {
      return res.status(400).json({ error: 'Check the request format.' })
    }
    if (error.status === 413) return res.status(413).json({ error: 'Request too large.' })
    console.error(error.message)
    res.status(500).json({ error: 'Something went wrong on the server. Try again.' })
  })
  return app
}
