import { createApp } from './app.js'
import { config } from './config.js'
import { botAvailable, botLib } from './lib/botbridge.js'

try {
  await botLib('dl.js')
} catch {
  // dl.js es opcional; solo ajusta DNS/undici
}

const app = createApp()

const server = app.listen(config.port, config.host, () => {
  const bot = botAvailable()
  console.log('')
  console.log('  ◈ WhatsApp API  ·  liquid glass edition')
  console.log(`  ➜ http://localhost:${config.port}`)
  console.log(`  ➜ API   http://localhost:${config.port}/api/v1`)
  console.log(`  ➜ Bot   ${bot ? config.botDir : 'NO ENCONTRADO (ajusta BOT_DIR)'}`)
  console.log(`  ➜ Auth  ${config.apiKey ? 'API key activa' : 'abierta (sin API_KEY)'}`)
  console.log('')
})

function shutdown(signal) {
  console.log(`\n${signal} recibido, cerrando...`)
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 5000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
