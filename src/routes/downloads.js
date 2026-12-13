import { Router } from 'express'
import { asyncHandler, ok, requireQuery } from '../lib/respond.js'
import * as downloads from '../services/downloads.js'

const router = Router()

router.get('/youtube', asyncHandler(async (req, res) => {
  const q = requireQuery(req, 'q')
  const mode = req.query.mode === 'video' ? 'video' : 'audio'
  const result = await downloads.downloadYouTube(q, mode)
  ok(res, result.media, { file: result.file })
}))

router.get('/tiktok', asyncHandler(async (req, res) => {
  const url = (req.query.url || '').toString().trim()
  const query = (req.query.q || '').toString().trim()
  if (!url && !query) {
    const error = new Error('Falta "url" o "q" (enlace o consulta de TikTok).')
    error.status = 400
    throw error
  }
  const result = await downloads.downloadTikTok({ url: query ? null : url, query: query || null })
  ok(res, result.media, { file: result.file })
}))

router.get('/spotify', asyncHandler(async (req, res) => {
  const q = requireQuery(req, 'q')
  const result = await downloads.downloadSpotify(q)
  ok(res, result.media, { file: result.file })
}))

router.get('/pinterest', asyncHandler(async (req, res) => {
  const url = requireQuery(req, 'url')
  const result = await downloads.downloadPinterest(url)
  ok(res, result.media, { file: result.file })
}))

export default router
