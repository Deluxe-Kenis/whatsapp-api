export function ok(res, data = null, extra = {}) {
  return res.json({ ok: true, data, ...extra })
}

export function fail(res, status, message, extra = {}) {
  return res.status(status).json({ ok: false, error: message, ...extra })
}

export function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next)
  }
}

export function requireQuery(req, name = 'q') {
  const value = (req.query[name] || '').toString().trim()
  if (!value) {
    const error = new Error(`Falta el parámetro "${name}".`)
    error.status = 400
    throw error
  }
  return value
}
