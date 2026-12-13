import { botLib } from '../lib/botbridge.js'

const SOURCE = 'https://spotscribe.io/spotify-transcript-generator'
const BYPASS = 'https://api.nexray.eu.cc/tools/bypass/cf'
const SITE_KEY = '0x4AAAAAACDof4iKvzPFrTnu'
const API = 'https://spotscribe.io/api/spotify/track'

const tokenCache = { value: '', expires: 0 }

function extractTrackId(raw) {
  const text = String(raw || '').trim()
  if (!text) return null
  const matched = text.match(/(?:spotify:track:|\/track\/)([A-Za-z0-9]{22})/i)
  if (matched) return matched[1]
  const bare = text.match(/\b([A-Za-z0-9]{22})\b/)
  return bare ? bare[1] : null
}

function coverUrl(album) {
  const list = album?.cover || album?.images || album?.coverArt || null
  if (typeof list === 'string') return list
  if (!Array.isArray(list) || !list.length) return null
  const sorted = list.filter(item => item?.url).sort((a, b) => (Number(b.width) || 0) - (Number(a.width) || 0))
  return sorted[0]?.url || null
}

function durationOf(info) {
  if (info?.durationText) return info.durationText
  const total = Math.round(Number(info?.durationMs || 0) / 1000)
  if (!total) return null
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

async function searchTrack(query) {
  const { fetchSpotifyTrack } = await botLib('spotify.js')
  const track = await fetchSpotifyTrack(query)
  const id = extractTrackId(track?.spotify_url || track?.url || track?.id || '')
  if (!id) throw new Error('La búsqueda no devolvió un enlace válido de Spotify.')
  return { id, track }
}

async function turnstileToken(force = false) {
  if (!force && tokenCache.value && tokenCache.expires > Date.now()) return tokenCache.value
  const { fetchJson } = await botLib('dl.js')
  const data = await fetchJson(BYPASS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: SOURCE, siteKey: SITE_KEY, mode: 'turnstile-min' }),
    timeoutMs: 40000
  })
  const token = data?.result?.token
    || data?.token
    || (typeof data?.result === 'string' ? data.result : null)
    || (typeof data?.data === 'string' ? data.data : data?.data?.token)
    || null
  if (!token || typeof token !== 'string') throw new Error('No se pudo obtener el token de acceso para la letra.')
  tokenCache.value = token.trim()
  tokenCache.expires = Date.now() + 120000
  return tokenCache.value
}

async function fetchTrack(id, force = false) {
  const { fetchJson } = await botLib('dl.js')
  const token = await turnstileToken(force)
  const endpoint = new URL(API)
  endpoint.searchParams.set('id', id)
  endpoint.searchParams.set('turnstileToken', token)
  return fetchJson(endpoint, {
    headers: { Accept: 'application/json, text/plain, */*', Referer: SOURCE },
    timeoutMs: 25000
  })
}

export async function getLyrics(input) {
  let id = extractTrackId(input)
  let searched = null
  if (!id) {
    searched = await searchTrack(input)
    id = searched.id
  }

  let data
  try {
    data = await fetchTrack(id)
  } catch {
    data = await fetchTrack(id, true)
  }

  const info = data?.trackInfo || data?.track || data?.data || {}
  const fallback = searched?.track || {}
  const title = info.name || fallback.title || null
  const artists = Array.isArray(info.artists)
    ? info.artists.map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean)
    : [fallback.artist].filter(Boolean)
  const album = info.album?.name || (typeof info.album === 'string' ? info.album : null) || fallback.album || null
  const duration = durationOf(info) || fallback.duration || null
  const lyrics = (data?.parsedLyrics?.lyrics || [])
    .map(item => (typeof item === 'string' ? item : item?.text || '').trim())
    .filter(Boolean)

  if (!lyrics.length) throw new Error('No se encontró la letra de esa canción.')

  return {
    id,
    title,
    artists,
    album,
    duration,
    cover: coverUrl(info.album) || fallback.cover || null,
    url: `https://open.spotify.com/track/${id}`,
    lyrics
  }
}

export async function getSpotifyTrack(query) {
  const { fetchSpotifyTrack } = await botLib('spotify.js')
  return fetchSpotifyTrack(query)
}
