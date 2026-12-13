import { config } from '../config.js'

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export function safeFileName(value) {
  return String(value || 'spotify').replace(/[^\w\s.-]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'spotify'
}

export async function fetchSpotifyTrack(query) {
  const endpoint = new URL(config.spotifyPlayApiUrl)
  endpoint.searchParams.set('q', query)

  const response = await fetch(endpoint, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(90000)
  })
  const data = await response.json().catch(() => null)

  if (!response.ok || data?.status === false) {
    throw new Error(data?.message || `Spotify HTTP ${response.status}`)
  }
  const track = data?.data
  if (!track?.mp3_url) throw new Error('La API no devolvió audio para esa canción.')
  return track
}

async function downloadAudio(url) {
  const attempts = [
    { 'User-Agent': USER_AGENT, Accept: 'audio/mpeg,*/*', Referer: 'https://open.spotify.com/' },
    { 'User-Agent': USER_AGENT, Accept: '*/*' },
    {}
  ]

  let lastStatus = 0
  for (const headers of attempts) {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(120000)
    }).catch(() => null)
    if (!response) continue
    lastStatus = response.status
    if (!response.ok) continue
    const buffer = Buffer.from(await response.arrayBuffer())
    if (buffer.length > 1024) return buffer
  }

  throw new Error(`No se pudo descargar el audio (HTTP ${lastStatus || 0}).`)
}

export async function fetchSpotifyAudio(query) {
  const primary = await fetchSpotifyTrack(query)
  try {
    return { track: primary, buffer: await downloadAudio(primary.mp3_url) }
  } catch (error) {
    const fallbackQuery = primary.spotify_url || primary.title || query
    if (!fallbackQuery || fallbackQuery === query) throw error
    const fallback = await fetchSpotifyTrack(fallbackQuery)
    return { track: fallback, buffer: await downloadAudio(fallback.mp3_url) }
  }
}
