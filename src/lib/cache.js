import { randomUUID } from 'node:crypto'
import { config } from '../config.js'

const store = new Map()

function prune() {
  const now = Date.now()
  for (const [id, entry] of store) {
    if (entry.expires <= now) store.delete(id)
  }
}

setInterval(prune, 60 * 1000).unref()

export function putFile(buffer, { mimetype = 'application/octet-stream', filename = 'file', meta = null } = {}) {
  if (!buffer || !buffer.length) throw new Error('No hay archivo para guardar.')
  const id = randomUUID()
  store.set(id, {
    buffer,
    mimetype,
    filename,
    meta,
    size: buffer.length,
    expires: Date.now() + config.fileTtlMs
  })
  return { id, url: `/api/v1/files/${id}`, size: buffer.length, mimetype, filename }
}

export function getFile(id) {
  prune()
  return store.get(id) || null
}

export function stats() {
  return { files: store.size }
}
