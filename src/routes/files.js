import { Router } from 'express'
import { getFile } from '../lib/cache.js'

const router = Router()

router.get('/:id', (req, res) => {
  const entry = getFile(req.params.id)
  if (!entry) return res.status(404).json({ ok: false, error: 'Archivo expirado o inexistente.' })

  const disposition = req.query.download ? 'attachment' : 'inline'
  res.set({
    'Content-Type': entry.mimetype,
    'Content-Length': String(entry.size),
    'Content-Disposition': `${disposition}; filename="${entry.filename}"`,
    'Cache-Control': 'private, max-age=900'
  })
  res.end(entry.buffer)
})

export default router
