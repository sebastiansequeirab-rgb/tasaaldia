const WEBHOOK = 'https://sebasaisolutions.app.n8n.cloud/webhook/cc67bc1f-faaa-4892-99ea-8072a493b2ba'

let sessionId   = crypto.randomUUID()
let userId      = null
let isSending   = false

/* ─── Inicializar tab AI ─────────────────────────── */
export function initAI(user, isPro) {
  userId = user?.id || null

  const gate = document.getElementById('ai-pro-gate')
  const chat = document.getElementById('ai-chat')
  if (!gate || !chat) return

  if (isPro) {
    gate.style.display = 'none'
    chat.style.display = 'flex'
    setupChat()
  } else {
    gate.style.display = 'flex'
    chat.style.display = 'none'
    setupGate()
  }
}

/* ─── Pro Gate ───────────────────────────────────── */
function setupGate() {
  document.querySelectorAll('.ai-promo-btn').forEach(btn => {
    btn.addEventListener('click', () => showToast('Próximamente'))
  })
}

/* ─── Chat ───────────────────────────────────────── */
function setupChat() {
  const sendBtn  = document.getElementById('ai-send-btn')
  const inputEl  = document.getElementById('ai-input')
  const newConv  = document.getElementById('ai-new-conv')

  sendBtn?.addEventListener('click', sendMessage)
  inputEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  })
  inputEl?.addEventListener('input', () => {
    const hasText = inputEl.value.trim().length > 0
    sendBtn.style.background = hasText ? '#00e5a0' : '#1a1a24'
    sendBtn.querySelector('svg').style.stroke = hasText ? '#000' : '#4a4a5a'
    // auto-grow
    inputEl.style.height = 'auto'
    inputEl.style.height = Math.min(inputEl.scrollHeight, 100) + 'px'
  })

  newConv?.addEventListener('click', () => {
    sessionId = crypto.randomUUID()
    const area = document.getElementById('ai-messages')
    if (area) area.innerHTML = ''
  })
}

/* ─── Enviar mensaje ─────────────────────────────── */
async function sendMessage() {
  if (isSending) return
  const inputEl = document.getElementById('ai-input')
  const text    = inputEl?.value.trim()
  if (!text) return

  isSending = true
  inputEl.value        = ''
  inputEl.style.height = 'auto'
  const sendBtn = document.getElementById('ai-send-btn')
  if (sendBtn) {
    sendBtn.disabled = true
    sendBtn.style.background = '#1a1a24'
    sendBtn.querySelector('svg').style.stroke = '#4a4a5a'
  }

  appendBubble('user', text)
  const typingId = appendTyping()

  try {
    const params = new URLSearchParams({ message: text, userId: userId || 'anon', sessionId })
    const res    = await fetch(`${WEBHOOK}?${params}`)
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const raw  = await res.json()
    const data = Array.isArray(raw) ? raw[0] : raw
    const reply = data?.output || data?.message || data?.text || data?.response
      || (typeof data === 'string' ? data : null)
      || 'Sin respuesta del asistente.'
    removeTyping(typingId)
    appendBubble('ai', reply)
  } catch (err) {
    removeTyping(typingId)
    appendError(err.message)
  } finally {
    isSending = false
    if (sendBtn) sendBtn.disabled = false
  }
}

/* ─── Burbuja usuario ────────────────────────────── */
function appendBubble(who, text) {
  const area = document.getElementById('ai-messages')
  if (!area) return
  const div = document.createElement('div')
  div.className = `ai-bubble ai-bubble--${who}`
  if (who === 'ai') {
    div.innerHTML = `
      <div class="ai-bubble-label">
        <svg width="12" height="12" viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="14" r="5.5" stroke="#00e5a0" stroke-width="1.4"/>
          <circle cx="14" cy="14" r="1.8" fill="#00e5a0"/>
          <line x1="14" y1="3" x2="14" y2="7.5" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
          <line x1="14" y1="20.5" x2="14" y2="25" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
          <line x1="3" y1="14" x2="7.5" y2="14" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
          <line x1="20.5" y1="14" x2="25" y2="14" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
        </svg>
        <span>VENEX AI</span>
      </div>
      <div class="ai-bubble-text">${escapeHtml(text)}</div>
    `
  } else {
    div.innerHTML = `<div class="ai-bubble-text">${escapeHtml(text)}</div>`
  }
  area.appendChild(div)
  area.scrollTop = area.scrollHeight
  return div
}

/* ─── Typing indicator ───────────────────────────── */
function appendTyping() {
  const area = document.getElementById('ai-messages')
  if (!area) return null
  const id  = 'typing-' + Date.now()
  const div = document.createElement('div')
  div.id        = id
  div.className = 'ai-bubble ai-bubble--ai ai-bubble--typing'
  div.innerHTML = `
    <div class="ai-bubble-label">
      <svg width="12" height="12" viewBox="0 0 28 28" fill="none">
        <circle cx="14" cy="14" r="5.5" stroke="#00e5a0" stroke-width="1.4"/>
        <circle cx="14" cy="14" r="1.8" fill="#00e5a0"/>
        <line x1="14" y1="3" x2="14" y2="7.5" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
        <line x1="14" y1="20.5" x2="14" y2="25" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
        <line x1="3" y1="14" x2="7.5" y2="14" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
        <line x1="20.5" y1="14" x2="25" y2="14" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
      <span>VENEX AI</span>
    </div>
    <div class="ai-typing-dots"><span></span><span></span><span></span></div>
  `
  area.appendChild(div)
  area.scrollTop = area.scrollHeight
  return id
}

function removeTyping(id) {
  if (!id) return
  document.getElementById(id)?.remove()
}

/* ─── Error burbuja ──────────────────────────────── */
function appendError(msg) {
  const area = document.getElementById('ai-messages')
  if (!area) return
  const div = document.createElement('div')
  div.className = 'ai-bubble ai-bubble--ai'
  div.innerHTML = `
    <div class="ai-bubble-label">
      <svg width="12" height="12" viewBox="0 0 28 28" fill="none">
        <circle cx="14" cy="14" r="5.5" stroke="#00e5a0" stroke-width="1.4"/>
        <circle cx="14" cy="14" r="1.8" fill="#00e5a0"/>
        <line x1="14" y1="3" x2="14" y2="7.5" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
        <line x1="20.5" y1="14" x2="25" y2="14" stroke="#00e5a0" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
      <span>VENEX AI</span>
    </div>
    <div class="ai-bubble-text" style="color:#FF6B35">Error de conexión. Intenta de nuevo.</div>
  `
  area.appendChild(div)
  area.scrollTop = area.scrollHeight
}

/* ─── Toast ──────────────────────────────────────── */
function showToast(msg) {
  let toast = document.getElementById('venex-toast')
  if (!toast) {
    toast = document.createElement('div')
    toast.id = 'venex-toast'
    toast.style.cssText = `
      position:fixed;bottom:90px;left:50%;transform:translateX(-50%);
      background:#1a1a24;border:1px solid rgba(255,255,255,.12);
      color:#fff;padding:10px 20px;border-radius:24px;font-size:13px;
      font-family:'DM Sans',sans-serif;z-index:9999;
      transition:opacity .3s;pointer-events:none;
    `
    document.body.appendChild(toast)
  }
  toast.textContent = msg
  toast.style.opacity = '1'
  clearTimeout(toast._t)
  toast._t = setTimeout(() => { toast.style.opacity = '0' }, 2000)
}

/* ─── Escape HTML ────────────────────────────────── */
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>')
}
