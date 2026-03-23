import { supabase } from './supabase.js'

/* ─── Identidad visual centralizada ─────────────── */
export const TASAS_CONFIG = {
  USDT_COMPRA: {
    label:   'USDT BUY',
    color:   '#00e5a0',   // verde brillante
    simbolo: '₮',
    badge:   'P2P',
  },
  USDT_VENTA: {
    label:   'USDT SELL',
    color:   '#FF6B35',
    simbolo: '₮',
    badge:   'P2P',
  },
  EUR: {
    label:   'EURO BCV',
    color:   '#4B9FE1',
    simbolo: '€',
    badge:   'BCV',
  },
  USD: {
    label:   'DOLAR BCV',
    color:   '#26A17B',   // verde oscuro
    simbolo: '$',
    badge:   'BCV',
  },
}

const ORDER = ['USDT_COMPRA', 'USDT_VENTA', 'EUR', 'USD']

/* ─── Parsear tasa (acepta coma o punto decimal) ─── */
function parseTasa(valor) {
  if (valor == null) return 0
  return parseFloat(String(valor).replace(',', '.')) || 0
}

/* ─── Fetch tasas actuales ───────────────────────── */
export async function fetchTasas() {
  const { data, error } = await supabase
    .from('tasas_bcv')
    .select('moneda, tasa, updated_at')
    .in('moneda', ORDER)
  if (error) throw error
  const map = {}
  for (const row of data) {
    map[row.moneda] = { tasa: parseTasa(row.tasa), updated_at: row.updated_at }
  }
  return map
}

/* ─── Fetch análisis IA ──────────────────────────── */
export async function fetchAnalisis() {
  const { data, error } = await supabase
    .from('texto_agente')
    .select('analisis, updated_at')
    .eq('id', 1)
    .single()
  if (error) return null
  return data
}

/* ─── Formatear tasa ─────────────────────────────── */
export function formatTasa(valor) {
  return Number(valor).toFixed(2)
}

/* ─── Renderizar 4 cards ─────────────────────────── */
export function renderTasas(tasas, contenedor) {
  if (!contenedor) return

  const fila = (moneda, isLast) => {
    const cfg  = TASAS_CONFIG[moneda]
    const data = tasas[moneda] || {}
    const tasa = formatTasa(data.tasa || 0)
    return `
    <div class="tasa-row${isLast ? ' tasa-row--last' : ''}" style="border-left:4px solid ${cfg.color}">
      <div class="tasa-row-left">
        <div class="tasa-ci" style="background:${cfg.color}22;color:${cfg.color}">${cfg.simbolo}</div>
        <div class="tasa-row-info">
          <div class="tasa-row-name">${cfg.label}</div>
          <span class="tasa-badge" style="background:${cfg.color}1a;color:${cfg.color};border:1px solid ${cfg.color}44">${cfg.badge}</span>
        </div>
      </div>
      <div class="tasa-row-right">
        <div class="tasa-row-price" style="color:${cfg.color}">${tasa}</div>
        <div class="tasa-row-unit" style="color:${cfg.color}99">VES</div>
      </div>
    </div>`
  }

  contenedor.innerHTML = ORDER.map((m, i) => fila(m, i === ORDER.length - 1)).join('')
}

/* ─── Colorear números en el texto IA ───────────── */
function colorearTextoIA(texto) {
  const escaped = texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  return escaped.replace(/([-+]?\d+[.,]\d+%?|[-+]?\d+%)/g, '<span class="ia-num">$1</span>')
}

/* ─── Renderizar análisis IA ─────────────────────── */
export function renderAnalisis(analisis, contenedor) {
  if (!contenedor) return
  // columna se llama "analisis" en la BD
  const texto = analisis?.analisis || analisis?.contenido
  if (!texto) {
    contenedor.style.display = 'none'
    return
  }
  contenedor.style.display = 'block'
  const textEl = contenedor.querySelector('#analisis-text')
  if (textEl) textEl.innerHTML = colorearTextoIA(texto)
}
