import { Router } from 'express'
import { asyncHandler, ok, requireQuery } from '../lib/respond.js'
import * as tools from '../services/tools.js'

const router = Router()

router.get('/pinterest', asyncHandler(async (req, res) => {
  const q = requireQuery(req, 'q')
  const data = await tools.searchPinterest(q, { count: req.query.count, scope: req.query.scope })
  ok(res, data)
}))

router.get('/tiktok-search', asyncHandler(async (req, res) => {
  const q = requireQuery(req, 'q')
  const data = await tools.searchTikTok(q, { count: req.query.count })
  ok(res, data)
}))

router.get('/tiktok-post', asyncHandler(async (req, res) => {
  const url = requireQuery(req, 'url')
  const data = await tools.getTikTokPost(url)
  ok(res, data)
}))

router.get('/pinterest-pin', asyncHandler(async (req, res) => {
  const url = requireQuery(req, 'url')
  const data = await tools.getPinterestPin(url)
  ok(res, data)
}))

export default router
