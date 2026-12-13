# WhatsApp API · Liquid Glass

REST API para bots de WhatsApp que expone **consultas, herramientas y descargas** desde un único servicio, con una interfaz web tipo *liquid glass* para probar cada endpoint en vivo.

Reutiliza los scrapers ya probados de tu bot (`../whatsapp-bot/src/lib`) sin acoplarse al socket de WhatsApp.

## Arranque

```bash
cd /workspace/whatsapp-api
npm install
cp .env.example .env   # opcional
npm start
```

- Web: `http://localhost:8787`
- API: `http://localhost:8787/api/v1`
- El servidor escucha en `0.0.0.0`, así que otros dispositivos de la red pueden consumirla.

Variables principales (`.env`):

| Variable | Default | Descripción |
| --- | --- | --- |
| `PORT` | `8787` | Puerto HTTP |
| `API_KEY` | vacío | Si se define, `/api/*` exige `x-api-key` |
| `BOT_DIR` | `vendor/bot` | Carpeta con los scrapers (`lib/` o `src/lib/`) |
| `FILE_TTL_MS` | `900000` | Vida de los enlaces de descarga |
| `MAX_FILE_BYTES` | `104857600` | Tamaño máximo por archivo |
| `RATE_LIMIT` | `60` | Solicitudes por IP y ventana |

## Formato de respuesta

Éxito:

```json
{ "ok": true, "data": {}, "file": { "id": "...", "url": "/api/v1/files/...", "size": 0, "mimetype": "", "filename": "" } }
```

Error:

```json
{ "ok": false, "error": "mensaje" }
```

Las descargas guardan el archivo en memoria y devuelven un `file.url` temporal (`FILE_TTL_MS`). Agrega `?download=1` al link para forzar la descarga.

## Endpoints

### Consultas

| Método | Ruta | Params |
| --- | --- | --- |
| GET | `/api/v1/queries/lyrics` | `q` (nombre, ID o URL de Spotify) |
| GET | `/api/v1/queries/spotify` | `q` |

### Herramientas

| Método | Ruta | Params |
| --- | --- | --- |
| GET | `/api/v1/tools/pinterest` | `q`, `count`, `scope=pins\|videos` |
| GET | `/api/v1/tools/tiktok-search` | `q`, `count` |
| GET | `/api/v1/tools/tiktok-post` | `url` |
| GET | `/api/v1/tools/pinterest-pin` | `url` |

### Descargas

| Método | Ruta | Params |
| --- | --- | --- |
| GET | `/api/v1/downloads/youtube` | `q` (consulta o URL), `mode=audio\|video` |
| GET | `/api/v1/downloads/tiktok` | `url` **o** `q` (enlace o consulta) |
| GET | `/api/v1/downloads/spotify` | `q` |
| GET | `/api/v1/downloads/pinterest` | `url` |

### Utilidades

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/v1/health` | Estado, uptime y si el bot está disponible |
| GET | `/api/v1/meta` | Catálogo de endpoints que consume la web |
| GET | `/api/v1/files/:id` | Sirve el archivo temporal |

## Ejemplos

```bash
# letra
curl "http://localhost:8787/api/v1/queries/lyrics?q=Coldplay%20Yellow"

# buscar en TikTok
curl "http://localhost:8787/api/v1/tools/tiktok-search?q=gatos&count=3"

# descargar audio de YouTube
curl "http://localhost:8787/api/v1/downloads/youtube?q=never%20gonna%20give%20you%20up&mode=audio"

# descargar el primer TikTok de una búsqueda
curl "http://localhost:8787/api/v1/downloads/tiktok?q=gatos%20graciosos"

# descargar un TikTok por enlace
curl "http://localhost:8787/api/v1/downloads/tiktok?url=https://www.tiktok.com/@user/video/..."

# con API key
curl -H "x-api-key: TU_CLAVE" "http://localhost:8787/api/v1/queries/spotify?q=Daft%20Punk"
```

Respuesta de descarga:

```json
{
  "ok": true,
  "data": { "id": "dQw4w9WgXcQ", "title": "...", "author": "...", "duration": 213, "mode": "audio" },
  "file": { "url": "/api/v1/files/abc", "mimetype": "audio/mpeg", "filename": "....mp3", "size": 3410590 }
}
```

## Estructura

```
src/
  index.js            arranque HTTP
  app.js              middlewares, CORS, errores
  config.js           variables de entorno
  lib/
    botbridge.js      importa los scrapers (vendor/bot o BOT_DIR)
    cache.js          archivos temporales en memoria
    guards.js         rate limit + API key
    respond.js        helpers de respuesta
    catalog.js        catálogo de endpoints (lo usa la web)
  services/           consultas, tools y descargas
  routes/             routers v1
public/               interfaz liquid glass (HTML/CSS/JS, sin build)
vendor/bot/           scrapers de YouTube, TikTok, Spotify, Pinterest
```

## Deploy gratis

El repo es autónomo (incluye `vendor/bot`), así que se despliega como un servicio Node normal:

- **Render** (recomendado): Web Service → Build `npm install` → Start `npm start`. Free tier con suspensión por inactividad.
- **Railway**: deploy desde GitHub, detecta Node. Crédito gratuito mensual.
- **Fly.io**: `fly launch` con Dockerfile; permite mantener la app despierta según uso.
- **Koyeb / Northflank**: free tier con deploy desde GitHub.
- **Vercel**: requiere adaptar a serverless (`api/index.js` + `vercel.json`); los archivos en memoria no persisten entre invocaciones, así que los enlaces de descarga son menos confiables.
- **Cloudflare Workers**: no compatible directamente (usa `express`/`fs`); requeriría reescritura.

En todos: configura `PORT` si el host lo exige y `API_KEY` para proteger la API. Evita hosts que solo sirven estáticos: necesitas ejecutar Node.

## Notas

- Incluye `vendor/bot` para funcionar solo; si quieres usar tu bot completo, define `BOT_DIR`.
- Pinterest en vídeo requiere `ffmpeg` instalado en el sistema.
- Los archivos viven en memoria: reiniciar el servidor invalida los enlaces.
- Pensado para PRoot/Android: sin build step ni dependencias pesadas de frontend.
