import express from 'express'
import multer from 'multer'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { checkModel, readSettings } from './validation.js'

const upload = multer({ limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 0 } })

export function createApp(settings, uploadDir) {
  const app = express()
  mkdirSync(uploadDir, { recursive: true })
  app.use(express.json({ limit: '8kb' }))
  app.use('/uploads', express.static(uploadDir, {
    index: false,
    setHeaders(res) {
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Content-Security-Policy', "default-src 'none'")
    },
  }))

  app.post('/api/models', upload.single('model'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Choose a model to upload.' })

    const { originalname, buffer } = req.file
    const extension = path.extname(originalname).toLowerCase()
    const error = checkModel(buffer, extension)
    if (error) return res.status(400).json({ error })

    const filename = randomUUID() + extension
    await writeFile(path.join(uploadDir, filename), buffer)
    res.status(201).json({ url: '/uploads/' + filename, name: originalname })
  })

  app.post('/api/settings', async (req, res) => {
    const view = readSettings(req.body)
    if (!view) return res.status(400).json({ error: 'Invalid viewer settings.' })

    view.timestamp = new Date()
    // Wait for the journal write before the UI reports that saving succeeded.
    const { insertedId } = await settings.insertOne(view, { writeConcern: { j: true } })
    res.status(201).json({ ...view, _id: insertedId })
  })

  app.get('/api/settings', async (req, res) => {
    const views = await settings.find().sort({ timestamp: -1 }).limit(20).toArray()
    res.json(views)
  })

  app.use(express.static('client/dist'))
  app.use((error, req, res, next) => {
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
