import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ffmpeg } from './ffmpeg.js'

const BASE_URL = 'https://www.pinterest.com'
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const SESSION_TTL = 30 * 60 * 1000
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

let session = null

async function fetchWithRetry(url, options = {}, attempts = 2) {
  let lastError = null
  for (let index = 0; index < attempts; index += 1) {
    try {
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(options.timeoutMs || 30000)
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response
    } catch (error) {
      lastError = error
      if (index < attempts - 1) await delay(400 * (index + 1))
    }
  }
  throw lastError || new Error('No se pudo conectar con Pinterest.')
}

function extractJsonScript(html, id) {
  const match = html.match(new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)<\\/script>`))
  if (!match) return null
  try {
    return JSON.parse(match[1])
  } catch {
    return null
  }
}

function cookieFromResponse(response, name) {
  const values = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie')].filter(Boolean)
  for (const value of values) {
    const match = value.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))
    if (match) return decodeURIComponent(match[1])
  }
  return null
}

function cookieHeader(response) {
  const values = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie')].filter(Boolean)
  return values.map(value => value.split(';')[0]).join('; ')
}

function searchPath(scope, query) {
  return `/search/${scope}/?q=${encodeURIComponent(query)}`
}

const PIN_PATH_RE = /\/pin\/([^/?#]+)/i

export function isPinterestUrl(value) {
  const text = String(value || '').trim()
  if (!/^https?:\/\//i.test(text) && !/^pin\.it\//i.test(text)) return false
  try {
    const url = new URL(/^pin\.it\//i.test(text) ? `https://${text}` : text)
    return /(^|\.)pinterest\.com$/i.test(url.hostname) || /^pin\.it$/i.test(url.hostname)
  } catch {
    return false
  }
}

function extractPinId(value) {
  const text = String(value || '').trim()
  if (/^\d+$/.test(text)) return text
  if (!isPinterestUrl(text)) return null
  try {
    const url = new URL(/^pin\.it\//i.test(text) ? `https://${text}` : text)
    const match = url.pathname.match(PIN_PATH_RE)
    if (match) return decodeURIComponent(match[1])
    if (/^pin\.it$/i.test(url.hostname)) {
      const short = url.pathname.split('/').filter(Boolean)[0]
      if (short) return decodeURIComponent(short)
    }
    return url.searchParams.get('pin_id') || url.searchParams.get('id') || null
  } catch {
    return null
  }
}

export async function resolvePinterestPinId(input) {
  const id = extractPinId(input)
  if (!id) throw new Error('No se pudo obtener el ID del pin de Pinterest.')
  if (/^\d+$/.test(id)) return id
  if (!isPinterestUrl(input)) throw new Error('El link de Pinterest no es válido.')
  const url = /^pin\.it\//i.test(String(input).trim()) ? `https://${String(input).trim()}` : String(input).trim()
  const response = await fetchWithRetry(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.9' },
    redirect: 'follow',
    timeoutMs: 30000
  })
  const finalId = extractPinId(response.url)
  if (finalId && /^\d+$/.test(finalId)) return finalId
  const html = await response.text()
  const numeric = html.match(/\/pin\/(\d+)\//)
  if (numeric) return numeric[1]
  throw new Error('Ese link de Pinterest no corresponde a un pin público.')
}

async function refreshSession(scope, query) {
  const url = `${BASE_URL}${searchPath(scope, query)}`
  const response = await fetchWithRetry(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
    redirect: 'follow'
  })
  const html = await response.text()
  const data = extractJsonScript(html, '__PWS_DATA__')
  session = {
    base: new URL(response.url).origin,
    cookie: cookieHeader(response),
    csrf: cookieFromResponse(response, 'csrftoken'),
    appVersion: data?.appVersion || null,
    handler: data?.initialHandlerId || null,
    refreshedAt: Date.now()
  }
  return session
}

function sessionValid() {
  return !!(
    session?.base
    && session.cookie
    && session.csrf
    && session.appVersion
    && session.handler
    && Date.now() - session.refreshedAt < SESSION_TTL
  )
}

function cleanText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim()
}

function normalizePin(item, query) {
  const pages = item.story_pin_data?.pages || []
  const imageSets = [item.images, ...pages.map(page => page.image?.images), ...pages.flatMap(page => (page.blocks || []).map(block => block.image?.images))]
  const imageSet = imageSets.find(set => set?.orig?.url || set?.originals?.url || set?.['736x']?.url || set?.['474x']?.url || set?.['236x']?.url) || {}
  const image = imageSet.orig?.url || imageSet.originals?.url || imageSet['736x']?.url || imageSet['474x']?.url || imageSet['236x']?.url || null
  const videoLists = [item.videos?.video_list, ...pages.map(page => page.video?.video_list), ...pages.flatMap(page => (page.blocks || []).map(block => block.video?.video_list))]
  const videos = videoLists.flatMap(list => Object.values(list || {})).filter(entry => entry?.url)
  const videoEntry = videos.find(entry => entry.url.includes('.m3u8')) || videos.find(entry => /\.mp4(\?|$)/i.test(entry.url)) || null
  const description = cleanText(item.closeup_unified_description || item.description || item.seo_description)
  return {
    id: item.id || item.node_id || null,
    query,
    title: cleanText(item.grid_title || item.title || item.auto_alt_text || item.seo_alt_text || description),
    author: cleanText(item.pinner?.username || item.pinner?.full_name),
    image,
    video: videoEntry?.url || null,
    durationMs: Number(videoEntry?.duration || 0),
    link: item.link || item.url || (item.id ? `${BASE_URL}/pin/${item.id}/` : null)
  }
}

export async function searchPinterest(query, options = {}) {
  const value = String(query || '').trim()
  if (!value) throw new Error('Falta la consulta de Pinterest.')
  const scope = options.scope === 'videos' ? 'videos' : 'pins'
  const count = Math.min(25, Math.max(1, Number(options.count) || 10))
  let lastError = null

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!sessionValid()) {
      try {
        await refreshSession(scope, value)
      } catch (error) {
        lastError = error
        continue
      }
    }
    const url = new URL('/resource/SearchResource/get/', session.base)
    url.searchParams.set('source_url', searchPath(scope, value))
    url.searchParams.set('data', JSON.stringify({
      options: { query: value, scope, page_size: count, bookmarks: [] },
      context: {}
    }))
    try {
      const response = await fetchWithRetry(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json, text/javascript, */*; q=0.01',
          'Accept-Language': 'en-US,en;q=0.9',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Pinterest-PWS-Handler': session.handler,
          'X-APP-VERSION': session.appVersion,
          'x-csrftoken': session.csrf,
          Cookie: session.cookie,
          Referer: `${session.base}${searchPath(scope, value)}`
        }
      })
      const payload = await response.json()
      const data = payload?.resource_response?.data
      const results = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []
      return results.map(item => normalizePin(item, value))
    } catch (error) {
      lastError = error
      session = null
    }
  }
  throw lastError || new Error('No se pudo consultar Pinterest.')
}

export async function getPinterestPin(input) {
  const id = await resolvePinterestPinId(input)
  let lastError = null
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!sessionValid()) {
      try {
        await refreshSession('pins', 'pinterest')
      } catch (error) {
        lastError = error
        continue
      }
    }
    const url = new URL('/resource/PinResource/get/', session.base)
    url.searchParams.set('source_url', `/pin/${id}/`)
    url.searchParams.set('data', JSON.stringify({
      options: { id, field_set_key: 'auth_web_main_pin', noCache: true },
      context: {}
    }))
    try {
      const response = await fetchWithRetry(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json, text/javascript, */*; q=0.01',
          'Accept-Language': 'en-US,en;q=0.9',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Pinterest-PWS-Handler': 'www/index.js',
          'X-APP-VERSION': session.appVersion,
          'x-csrftoken': session.csrf,
          Cookie: session.cookie,
          Referer: `${session.base}/pin/${id}/`
        }
      })
      const payload = await response.json()
      const data = payload?.resource_response?.data
      if (data?.id || data?.node_id) return normalizePin(data, id)
      lastError = new Error(payload?.resource_response?.message || 'No se encontró el pin.')
    } catch (error) {
      lastError = error
      session = null
    }
  }
  throw lastError || new Error('No se pudo consultar el pin de Pinterest.')
}

export async function downloadPinterestImage(url) {
  if (!/^https?:\/\//i.test(url || '')) throw new Error('Pinterest no devolvió una imagen válida.')
  const response = await fetchWithRetry(url, {
    headers: { 'User-Agent': USER_AGENT, Referer: `${BASE_URL}/` },
    timeoutMs: 60000
  }, 2)
  const contentLength = Number(response.headers.get('content-length') || 0)
  if (contentLength > 20 * 1024 * 1024) throw new Error('La imagen es demasiado grande.')
  return Buffer.from(await response.arrayBuffer())
}

export async function downloadPinterestVideo(url, options = {}) {
  if (!/^https?:\/\//i.test(url || '')) throw new Error('Pinterest no devolvió un vídeo válido.')
  const maxBytes = options.maxBytes || 50 * 1024 * 1024
  const dir = await mkdtemp(join(tmpdir(), 'pinterest-'))
  try {
    const output = join(dir, 'video.mp4')
    await ffmpeg(['-y', '-i', url, '-c', 'copy', '-bsf:a', 'aac_adtstoasc', '-movflags', '+faststart', output])
    const buffer = await readFile(output)
    if (buffer.length > maxBytes) throw new Error('El vídeo es demasiado grande.')
    return { buffer, mimetype: 'video/mp4' }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
