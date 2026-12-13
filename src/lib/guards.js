import { config } from '../config.js'

export function apiKeyAuth(req, res, next) {
  if (!config.apiKey) return next()
  const provided = req.get('x-api-key') || req.query.key || ''
  if (provided && provided === config.apiKey) return next()
  return res.status(401).json({ ok: false, error: 'API key inválida o ausente.' })
}

export function rateLimit(req, res, next) {
  const key = req.ip || req.socket.remoteAddress || 'anon'
  const now = Date.now()
  const bucket = hits.get(key)

  if (!bucket || bucket.reset <= now) {
    hits.set(key, { count: 1, reset: now + config.rateWindowMs })
    res.set('X-RateLimit-Remaining', String(config.rateLimit - 1))
    return next()
  }

  bucket.count += 1
  const remaining = Math.max(0, config.rateLimit - bucket.count)
  res.set('X-RateLimit-Remaining', String(remaining))
  res.set('X-RateLimit-Reset', String(Math.ceil(bucket.reset / 1000)))

  if (bucket.count > config.rateLimit) {
    const retry = Math.ceil((bucket.reset - now) / 1000)
    res.set('Retry-After', String(retry))
    return res.status(429).json({ ok: false, error: 'Demasiadas solicitudes, intenta más tarde.', retryAfter: retry })
  }
  return next()
}

const hits = new Map()

setInterval(() => {
  const now = Date.now()
  for (const [key, bucket] of hits) {
    if (bucket.reset <= now) hits.delete(key)
  }
}, 60 * 1000).unref()
