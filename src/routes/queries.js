import { Router } from 'express'
import { asyncHandler, ok, requireQuery } from '../lib/respond.js'
import * as queries from '../services/queries.js'

const router = Router()

router.get('/lyrics', asyncHandler(async (req, res) => {
  const q = requireQuery(req, 'q')
  const data = await queries.getLyrics(q)
  ok(res, data)
}))

router.get('/spotify', asyncHandler(async (req, res) => {
  const q = requireQuery(req, 'q')
  const data = await queries.getSpotifyTrack(q)
  ok(res, data)
}))

export default router
