import { config } from '../config.js'

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

async function fetchJson(url, timeoutMs = 30000, attempts = 2) {
  let lastError = null
  for (let index = 0; index < attempts; index += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs)
      })
      const text = await response.text()
      let data = null
      try { data = JSON.parse(text) } catch { throw new Error('La API devolvió HTML en lugar de JSON.') }
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return data
    } catch (error) {
      lastError = error
      if (index < attempts - 1) await delay(400 * (index + 1))
    }
  }
  throw lastError || new Error('No se pudo consultar la API.')
}

async function fetchBuffer(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: '*/*',
      'Accept-Language': 'en-US,en;q=0.9',
      Referer: 'https://neoxr.eu/',
      ...(options.headers || {})
    },
    signal: AbortSignal.timeout(options.timeoutMs || 90000)
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length) throw new Error('La API devolvió un archivo vacío.')
  const maxBytes = options.maxBytes || 20 * 1024 * 1024
  if (buffer.length > maxBytes) throw new Error('El archivo es demasiado grande.')
  return buffer
}

function nexaMedia(data, kind) {
  const item = data?.data || {}
  if (!data?.status || !item.url) throw new Error(data?.message || `Nexa no devolvió ${kind}.`)
  const extension = String(item.extension || (kind === 'video' ? 'mp4' : 'mp3')).toLowerCase()
  const isVideo = kind === 'video'
  return {
    id: String(data.id || '').trim(),
    title: String(data.title || '').trim(),
    author: String(data.channel || '').trim(),
    duration: Number(data.duration_seconds || 0),
    cover: data.thumbnail || null,
    audio: isVideo ? null : {
      url: item.url,
      container: extension,
      mimetype: /ogg|opus|webm/i.test(extension) ? 'audio/ogg; codecs=opus' : 'audio/mpeg',
      bitrate: Number(String(item.quality || '').replace(/\D/g, '')) || 128
    },
    video: isVideo ? {
      url: item.url,
      progressive: true,
      qualityLabel: String(item.quality || ''),
      mimetype: /webm/i.test(extension) ? 'video/webm' : 'video/mp4'
    } : null
  }
}

async function nexaAudio(input) {
  const url = new URL(config.ytPlayApiUrl)
  url.searchParams.set('q', String(input || '').trim())
  return nexaMedia(await fetchJson(url.href, 30000), 'audio')
}

async function nexaVideo(input) {
  const url = new URL(config.ytVideoApiUrl)
  url.searchParams.set('q', String(input || '').trim())
  return nexaMedia(await fetchJson(url.href, 90000), 'video')
}

export async function resolveYouTube(input) {
  return nexaAudio(input)
}

export async function getYouTubeVideo(input) {
  return nexaAudio(input)
}

export async function downloadNexaAudio(input, options = {}) {
  const media = typeof input === 'object' && input?.audio?.url ? input : await nexaAudio(input)
  const buffer = await fetchBuffer(media.audio.url, {
    maxBytes: options.maxBytes || 20 * 1024 * 1024
  })
  return { media, buffer, mimetype: media.audio.mimetype, container: media.audio.container }
}

export async function downloadNexaVideo(input, options = {}) {
  const media = typeof input === 'object' && input?.video?.url ? input : await nexaVideo(input)
  const buffer = await fetchBuffer(media.video.url, {
    maxBytes: options.maxBytes || 50 * 1024 * 1024,
    timeoutMs: 90000
  })
  return { media, buffer, mimetype: media.video.mimetype }
}

export async function downloadAudio(input, options = {}) {
  return downloadNexaAudio(input, options)
}

export async function downloadVideo(input, options = {}) {
  return downloadNexaVideo(input, options)
}
