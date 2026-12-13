import { Router } from 'express'
import { catalog } from '../lib/catalog.js'
import { botAvailable } from '../lib/botbridge.js'
import { stats as cacheStats } from '../lib/cache.js'

import queries from './queries.js'
import tools from './tools.js'
import downloads from './downloads.js'
import files from './files.js'

const router = Router()

router.get('/health', (req, res) => {
  res.set('Cache-Control', 'no-store')
  res.json({
    ok: true,
    status: 'online',
    uptime: process.uptime(),
    bot: botAvailable(),
    cache: cacheStats(),
    time: new Date().toISOString()
  })
})

router.get('/meta', (req, res) => {
  res.set('Cache-Control', 'no-store')
  res.json({ ok: true, data: catalog })
})

router.use('/queries', queries)
router.use('/tools', tools)
router.use('/downloads', downloads)
router.use('/files', files)

export default router
