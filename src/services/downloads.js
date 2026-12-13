import { botLib } from '../lib/botbridge.js'
import { putFile } from '../lib/cache.js'
import { config } from '../config.js'

function safeName(value = 'archivo') {
  return String(value).replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'archivo'
}

function extFromMime(mimetype, fallback) {
  if (!mimetype) return fallback
  if (mimetype.includes('mpeg')) return 'mp3'
  if (mimetype.includes('ogg') || mimetype.includes('opus')) return 'ogg'
  if (mimetype.includes('webm')) return 'webm'
  if (mimetype.includes('mp4')) return 'mp4'
  if (mimetype.includes('jpeg')) return 'jpg'
  if (mimetype.includes('png')) return 'png'
  return fallback
}

function ensureSize(buffer) {
  if (buffer.length > config.maxFileBytes) {
    throw new Error(`El archivo supera el límite de ${Math.round(config.maxFileBytes / 1024 / 1024)} MB.`)
  }
  return buffer
}

export async function downloadYouTube(input, mode = 'audio') {
  const yt = await botLib('youtube.js')
  const isVideo = mode === 'video'
  const result = isVideo ? await yt.downloadNexaVideo(input) : await yt.downloadNexaAudio(input)
  const media = result.media || {}
  const buffer = ensureSize(result.buffer)
  const mimetype = result.mimetype || (isVideo ? 'video/mp4' : 'audio/mpeg')
  const ext = isVideo ? extFromMime(mimetype, 'mp4') : (result.container || extFromMime(mimetype, 'mp3'))
  const filename = `${safeName(media.title || media.id || 'youtube')}.${ext}`
  const file = putFile(buffer, { mimetype, filename, meta: media })
  return {
    media: {
      id: media.id,
      title: media.title,
      author: media.author,
      duration: media.duration,
      cover: media.cover,
      mode: isVideo ? 'video' : 'audio'
    },
    file
  }
}

export async function downloadTikTok({ url = null, query = null } = {}) {
  const tiktok = await botLib('tiktok.js')
  let post

  if (query) {
    const posts = await tiktok.searchTikTokVideos(query, { count: 3 })
    post = (posts || []).find(item => item.video) || posts?.[0]
    if (!post) throw new Error('No se encontró un TikTok para esa consulta.')
  } else {
    if (!url) throw new Error('Indica un enlace o una consulta de TikTok.')
    post = await tiktok.getTikTokPost(url)
  }

  const target = post.video || post.audio || (post.images && post.images[0])
  if (!target) throw new Error('El TikTok no tiene medios descargables.')
  const buffer = ensureSize(await tiktok.downloadMedia(target))
  const isVideo = !!post.video
  const isAudio = !isVideo && !!post.audio
  const mimetype = isVideo ? 'video/mp4' : isAudio ? 'audio/mpeg' : 'image/jpeg'
  const ext = isVideo ? 'mp4' : isAudio ? 'mp3' : 'jpg'
  const filename = `${safeName(post.title || post.author || post.id || 'tiktok')}.${ext}`
  const file = putFile(buffer, { mimetype, filename, meta: post })
  return {
    media: {
      id: post.id,
      title: post.title,
      author: post.author,
      duration: post.duration,
      cover: post.cover,
      type: post.type,
      stats: post.stats,
      images: post.images || [],
      link: post.link || null
    },
    file
  }
}

export async function downloadSpotify(input) {
  const { fetchSpotifyAudio, safeFileName } = await botLib('spotify.js')
  const { track, buffer: raw } = await fetchSpotifyAudio(input)
  const buffer = ensureSize(raw)
  const filename = `${safeName(safeFileName(`${track.title || 'spotify'} - ${track.artist || ''}`))}.mp3`
  const file = putFile(buffer, { mimetype: 'audio/mpeg', filename, meta: track })
  return { media: track, file }
}

export async function downloadPinterest(input) {
  const pinterest = await botLib('pinterest.js')
  const pin = await pinterest.getPinterestPin(input)
  if (pin.video) {
    const { buffer: raw, mimetype } = await pinterest.downloadPinterestVideo(pin.video)
    const buffer = ensureSize(raw)
    const filename = `${safeName(pin.title || pin.id || 'pinterest')}.${extFromMime(mimetype, 'mp4')}`
    const file = putFile(buffer, { mimetype: mimetype || 'video/mp4', filename, meta: pin })
    return { media: { ...pin, type: 'video' }, file }
  }
  if (!pin.image) throw new Error('El pin no tiene imagen ni vídeo descargable.')
  const raw = await pinterest.downloadPinterestImage(pin.image)
  const buffer = ensureSize(raw)
  const filename = `${safeName(pin.title || pin.id || 'pinterest')}.jpg`
  const file = putFile(buffer, { mimetype: 'image/jpeg', filename, meta: pin })
  return { media: { ...pin, type: 'image' }, file }
}
