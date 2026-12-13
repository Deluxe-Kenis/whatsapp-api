import { config } from '../config.js'

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

function normalizeInput(input) {
  const value = String(input || '').trim().replace(/^\[|\]$/g, '')
  if (!value) throw new Error('Falta la URL de TikTok.')
  if (/^\d{6,}$/.test(value)) return `https://www.tiktok.com/video/${value}`
  if (!/^(https?:\/\/)?(www\.|vm\.|vt\.|m\.)?tiktok\.com\/\S+$/i.test(value)) {
    throw new Error('URL de TikTok inválida.')
  }
  return value.startsWith('http') ? value : `https://${value}`
}

async function fetchWithRetry(url, options = {}, attempts = 3) {
  let lastError = null
  for (let index = 0; index < attempts; index += 1) {
    try {
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(options.timeoutMs || 20000)
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response
    } catch (error) {
      lastError = error
      if (index < attempts - 1) await delay(400 * (index + 1))
    }
  }
  throw lastError || new Error('No se pudo conectar.')
}

function absoluteUrl(value, base) {
  if (typeof value !== 'string' || !value) return null
  if (/^https?:\/\//i.test(value)) return value
  if (value.startsWith('//')) return `https:${value}`
  if (value.startsWith('/')) return `${base}${value}`
  return null
}

function firstUrl(base, ...values) {
  for (const value of values) {
    const url = absoluteUrl(value, base)
    if (url) return url
  }
  return null
}

function apiUrl(path) {
  const base = new URL(config.tiktokApiUrl)
  if (!base.href.endsWith('/')) base.href += '/'
  return new URL(path, base.href)
}

function cleanQuery(query) {
  const value = String(query || '').trim().replace(/^#+/, '').replace(/\s+/g, ' ')
  if (!value) throw new Error('Falta la consulta de búsqueda.')
  return value.slice(0, 80)
}

function clampCount(value, fallback, max) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(1, Math.min(max, Math.floor(parsed)))
}

async function tikwmJson(path, params = {}) {
  const url = apiUrl(path)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
  }
  const response = await fetchWithRetry(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'en-US,en;q=0.9',
      Referer: 'https://www.tikwm.com/'
    },
    timeoutMs: 25000
  }, 2)
  const json = await response.json()
  if (json.code !== 0) throw new Error(json.msg || 'No se pudo consultar TikTok.')
  return json.data || {}
}

function normalizePost(data) {
  const base = new URL(config.tiktokApiUrl).origin
  const images = (Array.isArray(data.images) ? data.images : [])
    .map(url => absoluteUrl(url, base))
    .filter(Boolean)
  const video = firstUrl(base, data.hdplay, data.play, data.wmplay)
  const audio = firstUrl(base, data.music, data.music_info?.play)
  return {
    id: String(data.id || data.video_id || data.aweme_id || ''),
    type: images.length ? 'image' : video ? 'video' : audio ? 'audio' : 'unknown',
    title: String(data.title || '').trim(),
    author: String(data.author?.nickname || data.author?.unique_id || '').trim(),
    duration: Number(data.duration || data.music_info?.duration || 0),
    cover: firstUrl(base, data.origin_cover, data.cover, data.ai_dynamic_cover),
    video,
    images,
    audio,
    music: {
      title: String(data.music_info?.title || '').trim(),
      author: String(data.music_info?.author || '').trim()
    },
    stats: {
      plays: Number(data.play_count || 0),
      likes: Number(data.digg_count || 0),
      comments: Number(data.comment_count || 0),
      shares: Number(data.share_count || 0)
    }
  }
}

export async function getTikTokPost(input) {
  const url = new URL(config.tiktokApiUrl)
  url.searchParams.set('url', normalizeInput(input))
  url.searchParams.set('hd', '1')
  const response = await fetchWithRetry(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'en-US,en;q=0.9',
      Referer: 'https://www.tikwm.com/'
    },
    timeoutMs: 25000
  })
  const json = await response.json()
  if (json.code !== 0 || !json.data) throw new Error(json.msg || 'No se pudo resolver el TikTok.')
  return normalizePost(json.data)
}

export async function searchTikTokVideos(query, options = {}) {
  const keywords = cleanQuery(query)
  const count = clampCount(options.count, 3, 10)
  let challengeData = await tikwmJson('challenge/search', { keywords, count: 10, cursor: 0 })
  let challenges = Array.isArray(challengeData.challenge_list) ? challengeData.challenge_list : []
  if (!challenges.length && keywords.includes(' ')) {
    const firstWord = keywords.split(' ')[0]
    challengeData = await tikwmJson('challenge/search', { keywords: firstWord, count: 10, cursor: 0 })
    challenges = Array.isArray(challengeData.challenge_list) ? challengeData.challenge_list : []
  }
  if (!challenges.length) throw new Error('No se encontraron resultados para esa consulta.')
  const selected = challenges.find(item => String(item.cha_name || '').toLowerCase() === keywords.toLowerCase()) || challenges[0]
  if (!selected?.id) throw new Error('No se pudo seleccionar una búsqueda de TikTok.')
  await delay(400)
  const postsData = await tikwmJson('challenge/posts', {
    challenge_id: selected.id,
    count,
    cursor: 0,
    hd: 1
  })
  const posts = (Array.isArray(postsData.videos) ? postsData.videos : [])
    .map(normalizePost)
    .filter(post => post.type === 'video' && post.video)
    .slice(0, count)
  if (!posts.length) throw new Error('No se encontraron vídeos para esa consulta.')
  return posts
}

export async function downloadMedia(url, options = {}) {
  if (!/^https?:\/\//i.test(url || '')) throw new Error('El TikTok no devolvió una URL de medios válida.')
  const maxBytes = options.maxBytes || 100 * 1024 * 1024
  const referer = new URL(url).hostname.endsWith('tikwm.com')
    ? 'https://www.tikwm.com/'
    : 'https://www.tiktok.com/'
  const response = await fetchWithRetry(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: '*/*',
      'Accept-Language': 'en-US,en;q=0.9',
      Referer: referer
    },
    timeoutMs: options.timeoutMs || 30000
  }, 2)
  const contentLength = Number(response.headers.get('content-length') || 0)
  if (contentLength > maxBytes) throw new Error('El archivo es demasiado grande.')
  if (!response.body) return Buffer.from(await response.arrayBuffer())
  const reader = response.body.getReader()
  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.length
      if (total > maxBytes) {
        await reader.cancel()
        throw new Error('El archivo es demasiado grande.')
      }
      chunks.push(Buffer.from(value))
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks)
}
