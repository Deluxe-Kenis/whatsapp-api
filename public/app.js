const state = {
  catalog: [],
  active: 'queries',
  apiKey: localStorage.getItem('wa_api_key') || '',
  baseUrl: localStorage.getItem('wa_base_url') || ''
}

const $ = (sel) => document.querySelector(sel)
const el = (tag, cls, html) => {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (html !== undefined) node.innerHTML = html
  return node
}

const GROUP_META = {
  queries: { icon: 'search', accent: 'cyan' },
  tools: { icon: 'tool', accent: 'violet' },
  downloads: { icon: 'download', accent: 'emerald' }
}

const ICONS = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  tool: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5 5a2 2 0 1 0 2.8 2.8l5-5a4 4 0 0 0 5.4-5.4L15 11l-2-2Z"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M4 19h16"/></svg>'
}

let revealObserver = null

init()

async function init() {
  wireChrome()
  hydrateSettings()
  setupScrollProgress()
  setupReveal()
  pollHealth()
  setInterval(pollHealth, 20000)
  await loadCatalog()
}

function setupScrollProgress() {
  const bar = $('#scrollProgress')
  if (!bar) return
  let ticking = false
  const update = () => {
    ticking = false
    const doc = document.documentElement
    const max = doc.scrollHeight - doc.clientHeight
    const ratio = max > 0 ? Math.min(1, doc.scrollTop / max) : 0
    bar.style.transform = `scaleX(${ratio})`
  }
  const onScroll = () => {
    if (ticking) return
    ticking = true
    requestAnimationFrame(update)
  }
  document.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll)
  update()
}

function setupReveal() {
  if (!('IntersectionObserver' in window)) return
  revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('in')
      revealObserver.unobserve(entry.target)
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })
}

function decorateCards() {
  const cards = [...document.querySelectorAll('.card')]
  cards.forEach((card, index) => {
    const delay = Math.min(index * 60, 320)
    card.style.transitionDelay = `${delay}ms`
    setTimeout(() => { card.style.transitionDelay = '0ms' }, delay + 700)
    if (revealObserver) revealObserver.observe(card)
    else card.classList.add('in')

    if (card.dataset.glow) return
    card.dataset.glow = '1'
    let px = 0
    let py = 0
    let raf = 0
    card.addEventListener('pointermove', (event) => {
      px = event.clientX
      py = event.clientY
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const rect = card.getBoundingClientRect()
        card.style.setProperty('--mx', `${px - rect.left}px`)
        card.style.setProperty('--my', `${py - rect.top}px`)
      })
    }, { passive: true })
  })
}

async function loadCatalog() {
  try {
    const res = await fetch(`${base()}/api/v1/meta`)
    const json = await res.json()
    if (!json.ok) throw new Error(json.error || 'No se pudo cargar el catálogo.')
    state.catalog = json.data
    renderTabs()
    renderGrid()
  } catch (error) {
    const message = friendlyError(error)
    $('#grid').innerHTML = `<div class="result-error">No se pudo cargar el catálogo: ${escapeHtml(message)}</div>`
  }
}

function renderTabs() {
  const tabs = $('#tabs')
  tabs.innerHTML = ''
  tabs.appendChild(el('span', 'tab-indicator'))

  for (const group of state.catalog) {
    const btn = el('button', `tab${group.group === state.active ? ' active' : ''}`)
    btn.type = 'button'
    btn.dataset.group = group.group
    btn.setAttribute('role', 'tab')
    btn.setAttribute('aria-selected', String(group.group === state.active))
    btn.innerHTML = `<span style="width:16px;height:16px;display:inline-grid;place-items:center">${ICONS[GROUP_META[group.group]?.icon] || ''}</span>${group.title}<span class="count">${group.items.length}</span>`
    btn.onclick = () => selectGroup(group.group)
    tabs.appendChild(btn)
  }

  requestAnimationFrame(() => {
    moveIndicator()
    tabs.querySelector('.tab.active')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  })
}

function selectGroup(id) {
  if (state.active === id) return
  state.active = id
  for (const btn of document.querySelectorAll('#tabs .tab')) {
    const on = btn.dataset.group === id
    btn.classList.toggle('active', on)
    btn.setAttribute('aria-selected', String(on))
  }
  moveIndicator()
  document.querySelector(`#tabs .tab[data-group="${id}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  renderGrid()
}

let indicatorRaf = 0
function moveIndicator() {
  cancelAnimationFrame(indicatorRaf)
  indicatorRaf = requestAnimationFrame(() => {
    const tabs = $('#tabs')
    const indicator = tabs.querySelector('.tab-indicator')
    const active = tabs.querySelector('.tab.active')
    if (!indicator || !active) return
    indicator.style.width = `${active.offsetWidth}px`
    indicator.style.height = `${active.offsetHeight}px`
    indicator.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`
  })
}

function renderGrid() {
  const grid = $('#grid')
  grid.innerHTML = ''
  const group = state.catalog.find((g) => g.group === state.active)
  if (!group) return
  const accent = GROUP_META[group.group]?.accent || 'cyan'
  group.items.forEach((item, index) => grid.appendChild(buildCard(item, accent, index)))
  decorateCards()
  grid.classList.remove('swap')
  void grid.offsetWidth
  grid.classList.add('swap')
}

function buildCard(item, accent, index) {
  const card = el('article', 'card')
  card.dataset.accent = item.accent || accent
  card.style.animationDelay = `${index * 60}ms`

  const top = el('div', 'card-top')
  top.innerHTML = `<h3>${escapeHtml(item.name)}</h3><span class="pill-method">${item.method}</span>`
  card.appendChild(top)
  card.appendChild(el('p', 'desc', escapeHtml(item.description)))

  const form = el('form', 'form')
  const inputs = {}

  for (const param of item.params) {
    const field = el('label', 'field')
    field.appendChild(el('span', null, escapeHtml(param.label || param.name)))
    let input
    if (param.type === 'select') {
      input = el('select')
      for (const option of param.options || []) {
        const opt = el('option')
        opt.value = option
        opt.textContent = option
        input.appendChild(opt)
      }
    } else {
      input = el('input')
      input.type = param.type === 'number' ? 'number' : 'text'
      if (param.placeholder) input.placeholder = param.placeholder
      if (param.required) input.required = true
    }
    input.name = param.name
    inputs[param.name] = input
    field.appendChild(input)
    form.appendChild(field)
  }

  const submit = el('button', 'btn primary', `Ejecutar`)
  submit.type = 'submit'
  form.appendChild(submit)

  form.onsubmit = (event) => {
    event.preventDefault()
    const params = {}
    for (const [name, input] of Object.entries(inputs)) {
      const value = input.value.trim()
      if (value) params[name] = value
    }
    const missing = item.params.find((p) => p.required && !params[p.name])
    if (missing) {
      toast(`Falta "${missing.label || missing.name}"`, 'bad')
      return
    }
    runEndpoint(item, params, submit)
  }

  card.appendChild(form)
  return card
}

async function runEndpoint(item, params, button) {
  const url = new URL(`${base()}${item.path}`, location.origin)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  const full = url.toString()

  openSheet(item.path + url.search)
  renderLoading()
  const original = button.innerHTML
  button.disabled = true
  button.innerHTML = '<span class="spinner"></span> Ejecutando'

  try {
    const headers = {}
    if (state.apiKey) headers['x-api-key'] = state.apiKey
    const res = await fetch(url, { headers })
    const json = await res.json().catch(() => ({ ok: false, error: `Respuesta no JSON (HTTP ${res.status})` }))
    if (!res.ok || json.ok === false) throw new Error(json.error || `HTTP ${res.status}`)
    renderResult(json, full)
    toast('Listo', 'good')
  } catch (error) {
    const message = friendlyError(error)
    renderError(message)
    toast(message, 'bad')
  } finally {
    button.disabled = false
    button.innerHTML = original
  }
}

function renderLoading() {
  const body = $('#sheetBody')
  body.innerHTML = ''
  const card = el('div', 'media-bar')
  card.innerHTML = '<span class="spinner" style="width:22px;height:22px;border-color:rgba(255,255,255,0.2);border-top-color:#67e8f9"></span><span class="media-meta">Procesando… esto puede tardar unos segundos</span>'
  body.appendChild(card)
}

function renderError(message) {
  const body = $('#sheetBody')
  body.innerHTML = ''
  body.appendChild(el('div', 'result-error', escapeHtml(message)))
}

function renderResult(json, fullUrl) {
  const body = $('#sheetBody')
  body.innerHTML = ''

  const file = json.file
  const data = json.data
  lastResult = { json, data, file, fullUrl }
  wireCopyCurl(fullUrl)

  body.appendChild(buildResultActions(json, fullUrl, data, file))

  if (data && Array.isArray(data.lyrics) && data.lyrics.length) {
    if (data.cover) {
      const head = el('div', 'track-head')
      head.innerHTML = `<img loading="lazy" decoding="async" src="${escapeAttr(absolute(data.cover))}" alt="portada" onerror="this.style.display='none'"><div class="t"><strong>${escapeHtml(data.title || 'Canción')}</strong><span>${escapeHtml((data.artists || []).join(', ') || '')}${data.album ? ' · ' + escapeHtml(data.album) : ''}</span></div>`
      body.appendChild(head)
    }
    const box = el('div', 'lyrics-box')
    box.textContent = data.lyrics.join('\n')
    body.appendChild(box)
    body.appendChild(buildRawToggle(json))
    wireCopyCurl(fullUrl)
    return
  }

  if (file && file.url) {
    const media = el('div', 'result-media')
    const abs = absolute(file.url)
    const type = file.mimetype || ''
    if (type.startsWith('audio')) {
      media.innerHTML = `<audio controls autoplay src="${escapeAttr(abs)}"></audio>`
    } else if (type.startsWith('video')) {
      media.innerHTML = `<video controls playsinline autoplay src="${escapeAttr(abs)}"></video>`
    } else if (type.startsWith('image')) {
      media.innerHTML = `<img decoding="async" src="${escapeAttr(abs)}" alt="${escapeAttr(file.filename || 'imagen')}">`
    } else {
      media.innerHTML = `<div class="media-bar"><span class="media-meta">Archivo listo: ${escapeHtml(file.filename || '')}</span></div>`
    }
    body.appendChild(media)

    const bar = el('div', 'media-bar')
    const meta = el('div', 'media-meta')
    const title = data?.title || data?.media?.title || data?.author || file.filename
    meta.innerHTML = `<strong>${escapeHtml(String(title || 'Archivo'))}</strong>${formatSize(file.size)} · ${escapeHtml(file.mimetype || '')}`
    bar.appendChild(meta)
    const copy = el('button', 'btn ghost sm', 'Copiar enlace')
    copy.type = 'button'
    copy.onclick = () => copyText(abs, 'Enlace copiado')
    bar.appendChild(copy)
    const dl = el('a', 'btn primary', 'Descargar')
    dl.href = `${abs}${abs.includes('?') ? '&' : '?'}download=1`
    dl.setAttribute('download', file.filename || 'archivo')
    bar.appendChild(dl)
    body.appendChild(bar)

    body.appendChild(buildRawToggle(json))
    wireCopyCurl(fullUrl)
    return
  }

  body.appendChild(buildJsonView(json))
  wireCopyCurl(fullUrl)
}

function buildResultActions(json, fullUrl, data, file) {
  const row = el('div', 'result-actions')
  const add = (label, text, message) => {
    const button = el('button', 'btn sm', label)
    button.type = 'button'
    button.onclick = () => copyText(text, message)
    row.appendChild(button)
    return button
  }

  add('Copiar JSON', JSON.stringify(json, null, 2), 'JSON copiado')
  if (file?.url) add('Copiar enlace', absolute(file.url), 'Enlace copiado')
  if (data && Array.isArray(data.lyrics) && data.lyrics.length) add('Copiar letra', data.lyrics.join('\n'), 'Letra copiada')

  const curl = el('button', 'btn sm ghost', 'Copiar curl')
  curl.type = 'button'
  curl.onclick = () => copyText(currentCurl || fullUrl, 'curl copiado')
  row.appendChild(curl)

  return row
}

function buildRawToggle(json) {
  const wrap = el('details')
  const summary = el('summary', null, 'Ver JSON crudo')
  summary.style.cssText = 'cursor:pointer;color:var(--muted);font-size:12.5px;margin:6px 0'
  wrap.appendChild(summary)
  wrap.appendChild(buildJsonView(json))
  return wrap
}

function buildJsonView(json) {
  const pre = el('pre', 'json')
  pre.innerHTML = highlight(JSON.stringify(json, null, 2))
  return pre
}

function formatSize(bytes) {
  const value = Number(bytes) || 0
  if (!value) return ''
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let n = value
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i += 1 }
  return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${units[i]}`
}

function highlight(json) {
  const escaped = escapeHtml(json)
  return escaped.replace(/("(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(?:true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g, (match) => {
    let cls = 'j-num'
    if (match.startsWith('"')) cls = /:\s*$/.test(match) ? 'j-key' : 'j-str'
    else if (match === 'true' || match === 'false') cls = 'j-bool'
    else if (match === 'null') cls = 'j-null'
    return `<span class="${cls}">${match}</span>`
  })
}

/* ---------- chrome wiring ---------- */
function wireChrome() {
  $('#overlay').addEventListener('click', closeSheet)
  $('#closeSheet').addEventListener('click', closeSheet)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeSheet(); closeSettings() }
  })

  $('#settingsBtn').addEventListener('click', (e) => {
    e.stopPropagation()
    const panel = $('#settingsPanel')
    const show = !panel.classList.contains('show')
    panel.classList.toggle('show', show)
    $('#overlay').classList.toggle('show', show)
    panel.setAttribute('aria-hidden', String(!show))
  })
  document.addEventListener('click', (e) => {
    const panel = $('#settingsPanel')
    if (panel.classList.contains('show') && !panel.contains(e.target)) closeSettings()
  })
  $('#saveKey').addEventListener('click', () => {
    state.apiKey = $('#apiKeyInput').value.trim()
    state.baseUrl = $('#baseUrlInput').value.trim().replace(/\/+$/, '')
    if (state.apiKey) localStorage.setItem('wa_api_key', state.apiKey)
    else localStorage.removeItem('wa_api_key')
    if (state.baseUrl) localStorage.setItem('wa_base_url', state.baseUrl)
    else localStorage.removeItem('wa_base_url')
    closeSettings()
    toast('Configuración guardada', 'good')
  })
  $('#clearKey').addEventListener('click', () => {
    state.apiKey = ''
    state.baseUrl = ''
    localStorage.removeItem('wa_api_key')
    localStorage.removeItem('wa_base_url')
    hydrateSettings()
    toast('Configuración borrada', 'good')
  })
  $('#copyCurl').addEventListener('click', copyCurlCurrent)
  $('#copyResult').addEventListener('click', copyCurrentResult)
  window.addEventListener('resize', moveIndicator, { passive: true })
  $('#tabs').addEventListener('scroll', moveIndicator, { passive: true })
}

function hydrateSettings() {
  $('#apiKeyInput').value = state.apiKey
  $('#baseUrlInput').value = state.baseUrl
}

function closeSettings() {
  const panel = $('#settingsPanel')
  panel.classList.remove('show')
  panel.setAttribute('aria-hidden', 'true')
  if (!$('#sheet').classList.contains('show')) $('#overlay').classList.remove('show')
}

function openSheet(label) {
  $('#sheetMethod').textContent = 'GET'
  $('#sheetPath').textContent = label
  $('#sheet').classList.add('show')
  $('#sheet').setAttribute('aria-hidden', 'false')
  $('#overlay').classList.add('show')
  hideOverlay()
}

function closeSheet() {
  $('#sheet').classList.remove('show')
  $('#sheet').setAttribute('aria-hidden', 'true')
  if (!$('#settingsPanel').classList.contains('show')) $('#overlay').classList.remove('show')
}

function hideOverlay() {
  // overlay visible por el sheet; en desktop no bloquea el fondo del sheet
  $('#overlay').classList.add('show')
}

let currentCurl = ''
let lastResult = null
function wireCopyCurl(fullUrl) {
  const headers = state.apiKey ? `-H "x-api-key: ${state.apiKey}" ` : ''
  currentCurl = `curl "${fullUrl}" ${headers}`.trim()
}
function copyCurlCurrent() {
  const text = currentCurl || 'curl "' + `${base()}/api/v1/health` + '"'
  copyText(text, 'curl copiado')
}

async function copyText(text, okMessage = 'Copiado') {
  const value = String(text ?? '')
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value)
      toast(okMessage, 'good')
      return
    }
    throw new Error('clipboard no disponible')
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = value
      area.readOnly = true
      area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none'
      document.body.appendChild(area)
      area.focus()
      area.select()
      area.setSelectionRange(0, value.length)
      const done = document.execCommand('copy')
      area.remove()
      toast(done ? okMessage : 'No se pudo copiar', done ? 'good' : 'bad')
    } catch {
      toast('No se pudo copiar', 'bad')
    }
  }
}

function copyCurrentResult() {
  if (!lastResult) {
    toast('Aún no hay resultados', 'bad')
    return
  }
  const { data, file, json } = lastResult
  if (file?.url) return copyText(absolute(file.url), 'Enlace copiado')
  if (data && Array.isArray(data.lyrics) && data.lyrics.length) return copyText(data.lyrics.join('\n'), 'Letra copiada')
  return copyText(JSON.stringify(json, null, 2), 'JSON copiado')
}

async function pollHealth() {
  const status = $('#status')
  const dot = $('#statusDot')
  const text = $('#statusText')
  try {
    const res = await fetch(`${base()}/api/v1/health`, { cache: 'no-store' })
    const json = await res.json()
    if (!res.ok || !json.ok) throw new Error('offline')
    status.classList.add('online'); status.classList.remove('offline')
    text.textContent = `online · ${Math.floor(json.uptime)}s`
    dot.style.background = ''
  } catch {
    status.classList.remove('online'); status.classList.add('offline')
    text.textContent = 'offline'
  }
}

/* ---------- helpers ---------- */
function base() {
  return state.baseUrl || ''
}
function friendlyError(error) {
  const message = String(error?.message || error || 'Error desconocido')
  if (/failed to fetch|networkerror|load failed|fetch/i.test(message)) {
    return 'No se pudo conectar con la API. Verifica que el servidor esté encendido y la dirección sea correcta.'
  }
  return message
}
function absolute(url) {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  return `${base()}${url}` || url
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}
function escapeAttr(value) {
  return escapeHtml(value)
}
function toast(message, kind = '') {
  const container = $('#toasts')
  const node = el('div', `toast ${kind}`, escapeHtml(message))
  container.appendChild(node)
  setTimeout(() => {
    node.style.opacity = '0'
    node.style.transform = 'translateY(8px)'
    setTimeout(() => node.remove(), 250)
  }, 2600)
}
