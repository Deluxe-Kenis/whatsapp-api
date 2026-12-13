export const catalog = [
  {
    group: 'queries',
    title: 'Consultas',
    description: 'Búsqueda de información y metadatos.',
    accent: 'cyan',
    items: [
      {
        id: 'lyrics',
        name: 'Letras de canciones',
        description: 'Obtiene la letra sincronizada de una canción de Spotify por nombre, ID o enlace.',
        method: 'GET',
        path: '/api/v1/queries/lyrics',
        params: [{ name: 'q', label: 'Canción', placeholder: 'Coldplay Yellow o enlace de Spotify', required: true }]
      },
      {
        id: 'spotify',
        name: 'Spotify Track',
        description: 'Devuelve metadatos de una pista: título, artista, álbum, portada y duración.',
        method: 'GET',
        path: '/api/v1/queries/spotify',
        params: [{ name: 'q', label: 'Búsqueda', placeholder: 'Bad Bunny Monaco', required: true }]
      }
    ]
  },
  {
    group: 'tools',
    title: 'Herramientas',
    description: 'Búsquedas y resolución de contenido.',
    accent: 'violet',
    items: [
      {
        id: 'pinterest',
        name: 'Buscar en Pinterest',
        description: 'Busca pines o vídeos y devuelve imágenes, autor y enlaces.',
        method: 'GET',
        path: '/api/v1/tools/pinterest',
        params: [
          { name: 'q', label: 'Consulta', placeholder: 'tattoo minimalista', required: true },
          { name: 'count', label: 'Cantidad', placeholder: '10', type: 'number' },
          { name: 'scope', label: 'Tipo', type: 'select', options: ['pins', 'videos'] }
        ]
      },
      {
        id: 'tiktok-search',
        name: 'Buscar en TikTok',
        description: 'Busca vídeos por palabra clave y devuelve resultados con estadísticas.',
        method: 'GET',
        path: '/api/v1/tools/tiktok-search',
        params: [
          { name: 'q', label: 'Consulta', placeholder: 'gatos graciosos', required: true },
          { name: 'count', label: 'Cantidad', placeholder: '5', type: 'number' }
        ]
      }
    ]
  },
  {
    group: 'downloads',
    title: 'Descargas',
    description: 'Descarga medios y recibe un enlace temporal.',
    accent: 'emerald',
    items: [
      {
        id: 'youtube',
        name: 'YouTube',
        description: 'Descarga audio o vídeo de YouTube por consulta o URL. Devuelve un enlace temporal.',
        method: 'GET',
        path: '/api/v1/downloads/youtube',
        params: [
          { name: 'q', label: 'Consulta o URL', placeholder: 'never gonna give you up o https://youtu.be/...', required: true },
          { name: 'mode', label: 'Modo', type: 'select', options: ['audio', 'video'] }
        ]
      },
      {
        id: 'tiktok',
        name: 'TikTok (enlace)',
        description: 'Descarga el vídeo, audio o imagen de una publicación de TikTok.',
        method: 'GET',
        path: '/api/v1/downloads/tiktok',
        params: [{ name: 'url', label: 'Enlace de TikTok', placeholder: 'https://www.tiktok.com/@user/video/...', required: true }]
      },
      {
        id: 'tiktok-query',
        name: 'TikTok (consulta)',
        description: 'Busca un TikTok por palabra clave y descarga el primer resultado.',
        method: 'GET',
        path: '/api/v1/downloads/tiktok',
        params: [{ name: 'q', label: 'Consulta', placeholder: 'gatos graciosos', required: true }]
      },
      {
        id: 'spotify-download',
        name: 'Spotify Audio',
        description: 'Descarga el audio MP3 de una canción de Spotify.',
        method: 'GET',
        path: '/api/v1/downloads/spotify',
        params: [{ name: 'q', label: 'Canción', placeholder: 'Michael Jackson Billie Jean', required: true }]
      },
      {
        id: 'pinterest-download',
        name: 'Pinterest',
        description: 'Descarga la imagen o vídeo de un pin de Pinterest.',
        method: 'GET',
        path: '/api/v1/downloads/pinterest',
        params: [{ name: 'url', label: 'Enlace del pin', placeholder: 'https://www.pinterest.com/pin/...', required: true }]
      }
    ]
  }
]
