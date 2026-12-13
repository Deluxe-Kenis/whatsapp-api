import path from 'node:path'
import { fileURLToPath } from 'node:url'

try {
  process.loadEnvFile()
} catch {
  // .env es opcional
}

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')

export const config = {
  port: Number(process.env.PORT || 8787),
  host: process.env.HOST || '0.0.0.0',
  apiKey: (process.env.API_KEY || '').trim() || null,
  publicDir: path.join(root, 'public'),
  botDir: path.resolve(process.env.BOT_DIR || path.join(root, 'vendor', 'bot')),
  fileTtlMs: Number(process.env.FILE_TTL_MS || 15 * 60 * 1000),
  maxFileBytes: Number(process.env.MAX_FILE_BYTES || 100 * 1024 * 1024),
  rateLimit: Number(process.env.RATE_LIMIT || 60),
  rateWindowMs: Number(process.env.RATE_WINDOW_MS || 60 * 1000),
  requestTimeoutMs: Number(process.env.REQUEST_TIMEOUT_MS || 180000)
}
