import express from 'express'
import path from 'node:path'
import { config } from './config.js'
import { apiKeyAuth, rateLimit } from './lib/guards.js'
import api from './routes/index.js'

export function createApp() {
  const app = express()

  app.disable('x-powered-by')
  app.set('trust proxy', true)

  app.use((req, res, next) => {
    res.set('Access-Control-Allow-Origin', '*')
    res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
    res.set('Access-Control-Allow-Headers', 'Content-Type, x-api-key')
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    next()
  })

  app.use(express.json({ limit: '1mb' }))

  app.use((req, res, next) => {
    const timer = setTimeout(() => {
      if (!res.headersSent) res.status(504).json({ ok: false, error: 'La solicitud tardó demasiado.' })
    }, config.requestTimeoutMs)
    res.on('finish', () => clearTimeout(timer))
    res.on('close', () => clearTimeout(timer))
    next()
  })

  const apiGuards = [rateLimit, apiKeyAuth]

  app.use('/api', (req, res, next) => {
    res.set('X-API-Version', 'v1')
    next()
  })
  app.use('/api', ...apiGuards)
  app.use('/api/v1', api)

  app.use('/api', (req, res) => {
    res.status(404).json({ ok: false, error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` })
  })

  app.use(express.static(config.publicDir, { extensions: ['html'], maxAge: '1h' }))

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next()
    res.sendFile(path.join(config.publicDir, 'index.html'))
  })

  app.use((err, req, res, next) => {
    const status = Number(err?.status) || 500
    if (res.headersSent) return next(err)
    if (status >= 500) console.error('[api]', err)
    res.status(status).json({
      ok: false,
      error: status >= 500 ? (err?.message || 'Error interno del servidor.') : err.message
    })
  })

  return app
}
