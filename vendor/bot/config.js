import dotenv from 'dotenv'

dotenv.config()

export const config = {
  phoneNumber: (process.env.PHONE_NUMBER || '').replace(/\D/g, '') || null,
  pairingCode: process.env.PAIRING_CODE || null,
  prefix: process.env.PREFIX || '.',
  owner: (process.env.OWNER || '5491164431320').replace(/\D/g, '') || null,
  ownerLid: (process.env.OWNER_LID || '177597350707442').replace(/\D/g, '') || null,
  menuLink: (process.env.MENU_LINK || '').trim() || `https://wa.me/${(process.env.OWNER || '5491164431320').replace(/\D/g, '')}`,
  newsletterJid: (process.env.NEWSLETTER_JID || '').trim(),
  newsletterName: (process.env.NEWSLETTER_NAME || '').trim(),
  newsletterMessageId: Number(process.env.NEWSLETTER_MESSAGE_ID || 127),
  authDir: process.env.AUTH_DIR || './auth_info',
  logLevel: process.env.LOG_LEVEL || 'info',
  allowSelf: process.env.ALLOW_SELF !== 'false',
  cooldownMs: Number(process.env.COOLDOWN_MS || 800),
  hotReload: process.env.HOT_RELOAD !== 'false',
  tiktokApiUrl: process.env.TIKTOK_API_URL || 'https://www.tikwm.com/api/',
  ytPlayApiUrl: process.env.YT_PLAY_API_URL || 'https://api.nexadev.my.id/api/ytplay',
  ytVideoApiUrl: process.env.YT_VIDEO_API_URL || 'https://api.nexadev.my.id/api/ytvideo',
  nexaApiKey: process.env.NEXA_API_KEY || null,
  bypassApiUrl: process.env.BYPASS_API_URL || 'https://api.nexadev.my.id/api/bypass',
  robloxApiUrl: process.env.ROBLOX_API_URL || 'https://api.nexadev.my.id/api/roblox',
  spotifyPlayApiUrl: process.env.SPOTIFY_PLAY_API_URL || 'https://api.nexadev.my.id/api/spotifyplay',
  mediafireApiUrl: process.env.MEDIAFIRE_API_URL || 'https://api.nexadev.my.id/api/mediafire',
  instagramApiUrl: process.env.INSTAGRAM_API_URL || 'https://api.nexadev.my.id/api/ig',
  stickerlyApiUrl: (process.env.STICKERLY_API_URL || 'https://api.sticker.ly').replace(/\/+$/, ''),
  stickerSearchApiUrl: process.env.STICKER_SEARCH_API_URL || 'https://ikhlasapi.web.id/api/sticker/combot-search',
  logoApiUrl: process.env.LOGO_API_URL || 'https://api.logolava.com/v2/logo.png',
  logoVariationsApiUrl: process.env.LOGO_VARIATIONS_API_URL || 'https://api.logolava.com/v2/variations',
  logoApiKey: process.env.LOGO_API_KEY || '',
  hdApiUrl: process.env.HD_API_URL || 'https://api.nexadev.my.id/tools/hd/',
  catboxApiUrl: process.env.CATBOX_API_URL || 'https://catbox.moe/user/api.php',
  catboxUserhash: process.env.CATBOX_USERHASH || '',
  uguuApiUrl: process.env.UGUU_API_URL || 'https://uguu.se/upload.php',
  openrouterApiKey: process.env.OPENROUTER_API_KEY || null,
  openrouterBaseUrl: (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, ''),
  openrouterModel: process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3.5-lightning:free',
  openrouterChatModels: [...new Set((process.env.OPENROUTER_CHAT_MODELS || process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3.5-lightning:free,google/gemma-4-31b-it:free,liquid/lfm-3-1.7b:free,google/gemma-4-26b-a4b-it:free')
    .split(',')
    .map(model => model.trim())
    .filter(Boolean))],
  openrouterImageModel: process.env.OPENROUTER_IMAGE_MODEL || 'recraft/recraft-v4.1-flash-v2:free',
  openrouterTimeoutMs: Number(process.env.OPENROUTER_TIMEOUT_MS || 180000),
  autoIaCooldownMs: Number(process.env.AUTOIA_COOLDOWN_MS || 15000),
  autoIaMaxChars: Number(process.env.AUTOIA_MAX_CHARS || 500),
  ffUid: (process.env.FF_UID || '').replace(/\D/g, '') || null,
  ffPassword: process.env.FF_PASSWORD || null
}
