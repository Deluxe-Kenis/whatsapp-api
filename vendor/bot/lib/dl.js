import dns from 'node:dns'

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const URL_RE = /https?:\/\/[^\s<>"']+/i

try {
  dns.setDefaultResultOrder('ipv4first')
  const { Agent, setGlobalDispatcher } = await import('undici')
  setGlobalDispatcher(new Agent({ connect: { family: 4 } }))
} catch {}

export function quotedText(ctx) {
  const quoted = ctx.message.message?.extendedTextMessage?.contextInfo?.quotedMessage
  return quoted?.conversation || quoted?.extendedTextMessage?.text || ''
}

export function firstHttpUrl(text) {
  const match = String(text || '').match(URL_RE)
  return match ? match[0].replace(/[).,;]+$/, '') : null
}

export function inputUrl(ctx, pattern, label = 'un enlace') {
  const text = ctx.args.join(' ').trim() || quotedText(ctx)
  const url = firstHttpUrl(text)
  if (!url) throw new Error(`Falta ${label}.`)
  if (pattern && !pattern.test(url)) throw new Error(`El enlace no parece ser de ${label}.`)
  return url
}

export function humanSize(bytes) {
  const value = Number(bytes) || 0
  if (!value) return ''
  const units = ['B', 'KB', 'MB', 'GB']
  let index = 0
  let size = value
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024
    index += 1
  }
  return `${size.toFixed(size >= 10 || index === 0 ? 0 : 1)} ${units[index]}`
}

export async function fetchResponse(url, { method = 'GET', headers = {}, body, timeoutMs = 45000, redirect = 'follow' } = {}) {
  return fetch(url, {
    method,
    redirect,
    headers: {
      'User-Agent': USER_AGENT,
      'Accept-Language': 'es-AR,es;q=0.9,en;q=0.8',
      ...headers
    },
    body,
    signal: AbortSignal.timeout(timeoutMs)
  })
}

export async function fetchText(url, options = {}) {
  const response = await fetchResponse(url, options)
  const text = await response.text()
  if (!response.ok) throw new Error(`La API respondió HTTP ${response.status}.`)
  return text
}

export async function fetchJson(url, options = {}) {
  const response = await fetchResponse(url, options)
  const text = (await response.text()).replace(/^\uFEFF/, '').trim()
  if (!response.ok) throw new Error(`La API respondió HTTP ${response.status}.`)
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('La API devolvió una respuesta inválida.')
  }
}

export async function fetchBuffer(url, { headers = {}, maxBytes = 80 * 1024 * 1024, timeoutMs = 180000, referer } = {}) {
  const response = await fetchResponse(url, {
    headers: {
      ...(referer ? { Referer: referer } : {}),
      ...headers
    },
    timeoutMs
  })
  if (!response.ok) throw new Error(`No se pudo descargar el medio (HTTP ${response.status}).`)
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared && declared > maxBytes) {
    throw new Error(`El archivo pesa ${humanSize(declared)} y supera el límite de ${humanSize(maxBytes)}.`)
  }
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('El medio descargado está vacío.')
  if (buffer.length > maxBytes) {
    throw new Error(`El archivo pesa ${humanSize(buffer.length)} y supera el límite de ${humanSize(maxBytes)}.`)
  }
  return buffer
}

export async function sendVideo(ctx, buffer, caption, mimetype = 'video/mp4') {
  return ctx.sock.sendMessage(ctx.jid, {
    video: buffer,
    caption,
    mimetype
  }, { quoted: ctx.message })
}

export async function sendImages(ctx, buffers, caption) {
  if (!buffers.length) throw new Error('No hay imágenes para enviar.')
  if (buffers.length === 1) {
    return ctx.sock.sendMessage(ctx.jid, {
      image: buffers[0],
      caption
    }, { quoted: ctx.message })
  }
  const album = await ctx.sock.sendMessage(ctx.jid, {
    album: { expectedImageCount: buffers.length, expectedVideoCount: 0 }
  }, { quoted: ctx.message })
  for (let index = 0; index < buffers.length; index += 1) {
    await ctx.sock.sendMessage(ctx.jid, {
      image: buffers[index],
      caption: index === 0 ? caption : undefined,
      albumParentKey: album.key
    })
  }
  return album
}

export async function sendDocument(ctx, buffer, fileName, mimetype, caption) {
  return ctx.sock.sendMessage(ctx.jid, {
    document: buffer,
    fileName,
    mimetype,
    caption
  }, { quoted: ctx.message })
}
