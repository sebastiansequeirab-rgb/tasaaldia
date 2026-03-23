import { TASAS_CONFIG } from './tasas.js'

/* ─── Estado ─────────────────────────────────────── */
let tasasActuales = {}
let parActual     = 'USDT_COMPRA'
let isFlipped     = false   // false: top=divisa→bottom=VES | true: top=VES→bottom=divisa
let isUpdating    = false
let listenersInit = false

const PARES = ['USDT_COMPRA', 'USDT_VENTA', 'EUR', 'USD']

/* ─── Inicializar ────────────────────────────────── */
export function initCalculadora(tasas) {
  tasasActuales = tasas
  if (!document.getElementById('calc-input')) return
  if (!listenersInit) {
    setupListeners()
    listenersInit = true
  }
  updatePills()
  updateLabels()
  calcular()
}

/* ─── Listeners ──────────────────────────────────── */
function setupListeners() {
  document.getElementById('calc-input').addEventListener('input', (e) => {
    if (isUpdating) return
    formatInput(e.target)
    calcularDesde('top')
  })

  document.getElementById('calc-output').addEventListener('input', (e) => {
    if (isUpdating) return
    formatInput(e.target)
    calcularDesde('bottom')
  })

  document.getElementById('calc-flip')?.addEventListener('click', () => {
    // Guardar valor del top antes de voltear
    const topEl = document.getElementById('calc-input')
    const botEl = document.getElementById('calc-output')
    const topVal = topEl?.value || ''
    const botVal = botEl?.value || ''

    isFlipped = !isFlipped

    // Intercambiar valores mostrados
    isUpdating = true
    if (topEl) topEl.value = botVal
    if (botEl) botEl.value = topVal
    isUpdating = false

    updateLabels()
    renderRatePill(Number(tasasActuales[parActual]?.tasa || 0) || null)
  })

  document.querySelectorAll('.calc-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      parActual = btn.dataset.par
      clearBoth()
      updatePills()
      updateLabels()
    })
  })
}

/* ─── Calcular desde un campo ────────────────────── */
function calcularDesde(origen) {
  const topEl = document.getElementById('calc-input')
  const botEl = document.getElementById('calc-output')
  if (!topEl || !botEl) return

  const tasa = Number(tasasActuales[parActual]?.tasa || 0)
  if (tasa <= 0) return

  const srcEl = origen === 'top' ? topEl : botEl
  const dstEl = origen === 'top' ? botEl : topEl
  const monto = parseFloat(rawValue(srcEl.value))

  if (isNaN(monto) || monto <= 0) {
    isUpdating = true
    dstEl.value = ''
    dstEl.style.fontSize = ''
    isUpdating = false
    renderRatePill(null)
    return
  }

  // Determinar dirección
  // isFlipped=false: top=divisa, bottom=VES
  // isFlipped=true:  top=VES, bottom=divisa
  let resultado
  if (!isFlipped) {
    resultado = origen === 'top'
      ? monto * tasa    // divisa → VES
      : monto / tasa    // VES → divisa
  } else {
    resultado = origen === 'top'
      ? monto / tasa    // VES → divisa
      : monto * tasa    // divisa → VES
  }

  const digits   = Math.floor(Math.abs(resultado)).toString().length
  const fontSize = digits <= 6 ? '' : digits <= 9 ? '34px' : digits <= 12 ? '26px' : '20px'

  isUpdating = true
  dstEl.value          = fmt(resultado, 2)
  dstEl.style.fontSize = fontSize
  isUpdating = false
  srcEl.style.fontSize = ''

  renderRatePill(tasa)
}

/* ─── Calcular con último origen ────────────────── */
function calcular() {
  calcularDesde('top')
}

/* ─── Pills activos ──────────────────────────────── */
function updatePills() {
  document.querySelectorAll('.calc-pill').forEach(btn => {
    const isActive = btn.dataset.par === parActual
    const cfg = TASAS_CONFIG[btn.dataset.par]
    if (isActive) {
      btn.style.background  = cfg.color
      btn.style.color       = isLightColor(cfg.color) ? '#000' : '#fff'
      btn.style.borderColor = cfg.color
      btn.style.fontWeight  = '600'
    } else {
      btn.style.background  = '#1a1a24'
      btn.style.color       = '#4a4a5a'
      btn.style.borderColor = 'rgba(255,255,255,0.1)'
      btn.style.fontWeight  = '400'
    }
  })
}

/* ─── Contraste ──────────────────────────────────── */
function isLightColor(hex) {
  const r = parseInt(hex.slice(1,3), 16)
  const g = parseInt(hex.slice(3,5), 16)
  const b = parseInt(hex.slice(5,7), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 > 128
}

/* ─── Etiquetas según isFlipped ─────────────────── */
function updateLabels() {
  const cfg = TASAS_CONFIG[parActual]
  const topLabel = document.getElementById('calc-top-label')
  const topCur   = document.getElementById('calc-top-currency')
  const botLabel = document.getElementById('calc-bottom-label')
  const botCur   = document.getElementById('calc-bottom-currency')
  const topInput = document.getElementById('calc-input')
  const botInput = document.getElementById('calc-output')
  const topCard  = document.getElementById('calc-field-top')
  const botCard  = document.getElementById('calc-field-bottom')

  const divisaLabel = cfg.simbolo + ' ' + cfg.label
  const divisaCur   = parActual.replace('_COMPRA','').replace('_VENTA','')
  const vesColor    = '#EAB308'
  const vesLabel    = 'Bs BOLÍVARES'

  if (!isFlipped) {
    // top = divisa, bottom = VES
    if (topLabel) topLabel.textContent = divisaLabel
    if (topCur)   { topCur.textContent = divisaCur || parActual; topCur.style.color = cfg.color }
    if (botLabel) botLabel.textContent = vesLabel
    if (botCur)   { botCur.textContent = 'VES'; botCur.style.color = vesColor }
    if (topInput) topInput.style.color = cfg.color
    if (botInput) botInput.style.color = vesColor
    if (topCard)  topCard.style.borderColor  = cfg.color + '40'
    if (botCard)  botCard.style.borderColor  = 'rgba(234,179,8,0.25)'
  } else {
    // top = VES, bottom = divisa
    if (topLabel) topLabel.textContent = vesLabel
    if (topCur)   { topCur.textContent = 'VES'; topCur.style.color = vesColor }
    if (botLabel) botLabel.textContent = divisaLabel
    if (botCur)   { botCur.textContent = divisaCur || parActual; botCur.style.color = cfg.color }
    if (topInput) topInput.style.color = vesColor
    if (botInput) botInput.style.color = cfg.color
    if (topCard)  topCard.style.borderColor  = 'rgba(234,179,8,0.25)'
    if (botCard)  botCard.style.borderColor  = cfg.color + '40'
  }
}

/* ─── Formatear input ────────────────────────────── */
function formatInput(el) {
  const raw = rawValue(el.value)
  if (raw === '' || raw === '.') return
  const dotIdx  = raw.indexOf('.')
  const intPart = (dotIdx >= 0 ? raw.slice(0, dotIdx) : raw)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const decPart = dotIdx >= 0 ? raw.slice(dotIdx + 1) : null
  isUpdating = true
  el.value = decPart !== null ? `${intPart}.${decPart}` : intPart
  isUpdating = false
}

function rawValue(str) {
  return str.replace(/,/g, '').replace(/[^\d.]/g, '')
}

/* ─── Limpiar ────────────────────────────────────── */
function clearBoth() {
  isFlipped  = false
  isUpdating = true
  const inp = document.getElementById('calc-input')
  const out = document.getElementById('calc-output')
  if (inp) { inp.value = ''; inp.style.fontSize = '' }
  if (out) { out.value = ''; out.style.fontSize = '' }
  isUpdating = false
  renderRatePill(null)
}

/* ─── Pill tasa activa ───────────────────────────── */
function renderRatePill(tasa) {
  const el  = document.getElementById('calc-rate-pill')
  const cfg = TASAS_CONFIG[parActual]
  if (!el) return
  if (!tasa) { el.style.display = 'none'; return }
  el.style.display     = 'inline-flex'
  el.style.background  = cfg.color + '22'
  el.style.borderColor = cfg.color + '66'
  el.style.color       = cfg.color
  el.textContent       = `${tasa.toFixed(2)} VES / ${cfg.simbolo}`
}

/* ─── Formato en-US ──────────────────────────────── */
function fmt(n, dec = 2) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  }).format(n)
}

/* ─── Auto-refresh ───────────────────────────────── */
export function actualizarTasas(tasas) {
  tasasActuales = tasas
  calcular()
}
