import { botLib } from '../lib/botbridge.js'

function toInt(value, fallback, min, max) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(min, Math.min(max, Math.floor(parsed)))
}

export async function searchPinterest(query, { count = 10, scope = 'pins' } = {}) {
  const { searchPinterest } = await botLib('pinterest.js')
  return searchPinterest(query, { count: toInt(count, 10, 1, 25), scope: scope === 'videos' ? 'videos' : 'pins' })
}

export async function searchTikTok(query, { count = 5 } = {}) {
  const { searchTikTokVideos } = await botLib('tiktok.js')
  return searchTikTokVideos(query, { count: toInt(count, 5, 3, 10) })
}

export async function getPinterestPin(input) {
  const { getPinterestPin } = await botLib('pinterest.js')
  return getPinterestPin(input)
}

export async function getTikTokPost(input) {
  const { getTikTokPost } = await botLib('tiktok.js')
  return getTikTokPost(input)
}

export async function getSpotifyTrack(query) {
  const { fetchSpotifyTrack } = await botLib('spotify.js')
  return fetchSpotifyTrack(query)
}
