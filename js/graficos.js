import { supabase } from './supabase.js'
import { TASAS_CONFIG } from './tasas.js'

const MONEDAS = ['USDT_COMPRA', 'USDT_VENTA', 'EUR', 'USD']

const COLORES = {
  USDT_COMPRA: { line: '#00e5a0', fill: 'rgba(0,229,160,0.08)'    },
  USDT_VENTA:  { line: '#FF6B35', fill: 'rgba(255,107,53,0.08)'   },
  EUR:         { line: '#4B9FE1', fill: 'rgba(75,159,225,0.08)'   },
  USD:         { line: '#26A17B', fill: 'rgba(38,161,123,0.08)'   },
}

let chartInstance = null
let currentPeriod = 7   // 0.042 ≈ 1H, 1 = 1D, 7 = 7D, 30 = 30D
let tabsListening = false

/* ─── Parsear "457,04" → 457.04 ─────────────────── */
function p(val) {
  return parseFloat(String(val || 0).replace(',', '.')) || 0
}

/* ─── Parsear "DD/MM/YYYY" → objeto Date ─────────── */
function fechaToDate(fechaStr, horaStr) {
  const [d, m, y]   = String(fechaStr || '').split('/')
  const [hh, mm, ss] = String(horaStr || '00:00:00').split(':')
  if (!y) return null
  return new Date(+y, +m - 1, +d, +hh || 0, +mm || 0, +ss || 0)
}

/* ─── Fetch todo el historial (ordenamos en JS) ──── */
async function fetchHistorial() {
  const { data, error } = await supabase
    .from('historial_tasas')
    .select('*')
  if (error) throw error
  // Ordenar por # ascendente
  return (data || []).sort((a, b) => (a['#'] || 0) - (b['#'] || 0))
}

/* ─── Filtrar por período ────────────────────────── */
function filtrarPorPeriodo(filas, dias) {
  const ahora = new Date()
  const desde = new Date(ahora.getTime() - dias * 24 * 60 * 60 * 1000)
  return filas.filter(row => {
    const dt = fechaToDate(row.FECHA, row.HORA)
    return dt && dt >= desde
  })
}

/* ─── Agrupar por fecha (día), última entrada ──── */
function agruparPorFecha(filas) {
  const map = {}
  for (const row of filas) {
    const dt = fechaToDate(row.FECHA, row.HORA)
    if (!dt) continue
    const key = dt.toISOString().slice(0, 10) // YYYY-MM-DD
    if (!map[key]) map[key] = []
    map[key].push(row)
  }
  // Para cada fecha, última fila del día
  const result = {}
  for (const [key, rows] of Object.entries(map)) {
    const last = rows[rows.length - 1]
    result[key] = {
      USDT_COMPRA: p(last['BUY USDT']),
      USDT_VENTA:  p(last['SELL USDT']),
      EUR:         p(last.EUR),
      USD:         p(last.USD),
    }
  }
  return result
}

/* ─── Agrupar por hora (para 24H) ───────────────── */
function agruparPorHora(filas) {
  // Devuelve array de {label, USDT_COMPRA, USDT_VENTA, EUR, USD}
  return filas.map(row => ({
    label:       String(row.HORA || '').slice(0, 5),
    USDT_COMPRA: p(row['BUY USDT']),
    USDT_VENTA:  p(row['SELL USDT']),
    EUR:         p(row.EUR),
    USD:         p(row.USD),
  }))
}

/* ─── Calcular stats ─────────────────────────────── */
function calcStats(allRows, filasDelDia) {
  // Apertura: primer registro del día más reciente a las 6:30 o el primero disponible
  const apertura = filasDelDia.find(r => r.HORA >= '06:30:00') || filasDelDia[0]
  const aperturaVal = apertura ? p(apertura['SELL USDT']) : null

  const vals = allRows.map(r => p(r['SELL USDT'])).filter(Boolean)

  const maxVal = vals.length ? Math.max(...vals) : null
  const minVal = vals.length ? Math.min(...vals) : null

  // VS BCV = diferencial USDT SELL vs USD promedio
  const diffs = allRows
    .map(r => ({ s: p(r['SELL USDT']), u: p(r.USD) }))
    .filter(x => x.s > 0 && x.u > 0)
    .map(x => (x.s - x.u) / x.u * 100)
  const difAvg = diffs.length ? diffs.reduce((a, b) => a + b, 0) / diffs.length : null

  return { aperturaVal, maxVal, minVal, difAvg }
}

/* ─── Actualizar stats en DOM ────────────────────── */
function updateStats({ aperturaVal, maxVal, minVal, difAvg }) {
  const fmt2 = (n) => n != null ? n.toFixed(2) : '—'
  const el   = (id) => document.getElementById(id)

  if (el('stat-apertura')) el('stat-apertura').textContent = aperturaVal != null ? fmt2(aperturaVal) : '—'
  if (el('stat-max'))      el('stat-max').textContent      = maxVal != null ? fmt2(maxVal) : '—'
  if (el('stat-min'))      el('stat-min').textContent      = minVal != null ? fmt2(minVal) : '—'
  if (el('stat-dif')) {
    if (difAvg != null) {
      const signo = difAvg >= 0 ? '+' : ''
      el('stat-dif').textContent = `${signo}${difAvg.toFixed(2)}%`
      el('stat-dif').style.color = difAvg >= 0 ? '#00e5a0' : 'var(--danger)'
    } else {
      el('stat-dif').textContent = '—'
      el('stat-dif').style.color = ''
    }
  }
}

/* ─── Formato eje X (días) ───────────────────────── */
function formatLabelDia(isoDate, dias) {
  const [y, m, d] = isoDate.split('-').map(Number)
  const fecha = new Date(y, m - 1, d)
  return dias <= 7
    ? fecha.toLocaleDateString('es-VE', { weekday: 'short', day: 'numeric' })
    : fecha.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })
}

/* ─── Tooltip externo ────────────────────────────── */
function externalTooltip({ tooltip }) {
  const bar = document.getElementById('chart-tooltip-bar')
  if (!bar) return
  if (!tooltip.dataPoints?.length) return

  bar.style.display = 'flex'
  const label = tooltip.dataPoints[0]?.label || ''
  const items = tooltip.dataPoints
    .map(dp => `
      <div class="tt-item" style="border-left:2px solid ${dp.dataset.borderColor}">
        <span class="tt-item-name" style="color:${dp.dataset.borderColor}">${dp.dataset.label}</span>
        <span class="tt-item-val" style="color:${dp.dataset.borderColor}">${dp.parsed.y.toFixed(2)}</span>
      </div>`)
    .join('')
  bar.innerHTML = `
    <div class="tt-header">
      <span class="tt-label">${label}</span>
      <button id="chart-tooltip-close" aria-label="Cerrar">×</button>
    </div>
    <div class="tt-grid">${items}</div>
  `
  // Re-attach close listener cada vez que se regenera el HTML
  bar.querySelector('#chart-tooltip-close')?.addEventListener('click', () => {
    bar.style.display = 'none'
  })
}

function setupTooltipClose() {
  // Cerrar tocando fuera del chart-card
  document.addEventListener('touchstart', (e) => {
    const bar = document.getElementById('chart-tooltip-bar')
    if (!bar || bar.style.display === 'none') return
    const card = bar.closest('.chart-card')
    if (card && !card.contains(e.target)) bar.style.display = 'none'
  }, { passive: true })
}

/* ─── Chart config ───────────────────────────────── */
function chartConfig(labels, datasets) {
  const isLight = document.body.classList.contains('light')
  const gridClr = isLight ? 'rgba(0,0,80,0.06)'  : 'rgba(255,255,255,0.03)'
  const tickClr = isLight ? '#94A3B8'             : '#444444'

  return {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: false,
          external: externalTooltip,
        }
      },
      scales: {
        x: {
          grid: { color: gridClr, drawBorder: false },
          ticks: {
            color: tickClr,
            font: { size: 10, family: 'DM Sans' },
            maxTicksLimit: currentPeriod === 1 ? 8 : 7,
            maxRotation: 0
          }
        },
        y: {
          position: 'right',
          grid: { color: gridClr, drawBorder: false },
          ticks: {
            color: tickClr,
            font: { size: 10, family: 'DM Sans' },
            callback: (v) => v.toFixed(0)
          }
        }
      }
    }
  }
}

/* ─── Construir datasets ─────────────────────────── */
function buildDatasets(sortedKeys, data, is24h) {
  return MONEDAS.map(moneda => ({
    label: TASAS_CONFIG[moneda].label,
    data: sortedKeys.map(k => is24h ? data[k][moneda] : (data[k]?.[moneda] ?? null)),
    borderColor: COLORES[moneda].line,
    backgroundColor: COLORES[moneda].fill,
    fill: true,
    borderWidth: moneda === 'USDT_COMPRA' ? 2.2 : 1.8,
    pointRadius: 0,
    pointHoverRadius: 4,
    tension: 0.4,
    spanGaps: true
  }))
}

/* ─── Cargar y renderizar ────────────────────────── */
let cachedFilas = null

async function loadAndRender(dias) {
  const canvas = document.getElementById('chart-main')
  if (!canvas) return

  try {
    if (!cachedFilas) cachedFilas = await fetchHistorial()

    const is24h = dias === 1
    const filasFiltradas = filtrarPorPeriodo(cachedFilas, dias)

    // Para stats: filas del día más reciente
    const hoy = cachedFilas.length
      ? fechaToDate(cachedFilas[cachedFilas.length - 1].FECHA, '00:00:00')
      : null
    const filasHoy = hoy
      ? cachedFilas.filter(r => {
          const dt = fechaToDate(r.FECHA, r.HORA)
          return dt && dt.toDateString() === hoy.toDateString()
        })
      : []

    const stats = calcStats(filasFiltradas, filasHoy)
    updateStats(stats)

    let labels, datasets

    if (is24h) {
      const items = agruparPorHora(filasFiltradas)
      labels   = items.map(i => i.label)
      datasets = MONEDAS.map(moneda => ({
        label: TASAS_CONFIG[moneda].label,
        data: items.map(i => i[moneda]),
        borderColor: COLORES[moneda].line,
        backgroundColor: COLORES[moneda].fill,
        fill: true,
        borderWidth: moneda === 'USDT_COMPRA' ? 2.2 : 1.8,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.4,
        spanGaps: true
      }))
    } else {
      const porFecha    = agruparPorFecha(filasFiltradas)
      const sortedDates = Object.keys(porFecha).sort()
      labels   = sortedDates.map(d => formatLabelDia(d, dias))
      datasets = buildDatasets(sortedDates, porFecha, false)
    }

    if (chartInstance) {
      chartInstance.data.labels   = labels
      chartInstance.data.datasets = datasets
      chartInstance.update('active')
    } else {
      chartInstance = new Chart(canvas.getContext('2d'), chartConfig(labels, datasets))
    }
  } catch (err) {
    console.error(err)
    canvas.parentElement.innerHTML =
      `<p style="color:var(--muted);font-size:12px;text-align:center;padding:40px 0">No hay datos históricos disponibles</p>`
  }
}

/* ─── Inicializar ────────────────────────────────── */
export async function initGraficos() {
  await loadAndRender(7)
  setupTooltipClose()
  if (!tabsListening) {
    tabsListening = true
    document.querySelectorAll('.period-tab').forEach(btn => {
      btn.addEventListener('click', async () => {
        const period = parseFloat(btn.dataset.period)
        if (period === currentPeriod) return
        currentPeriod = period
        document.querySelectorAll('.period-tab').forEach(b => b.classList.remove('active'))
        btn.classList.add('active')
        await loadAndRender(period)
      })
    })
  }
}

/* ─── Leyenda ────────────────────────────────────── */
export function renderLeyenda(contenedorId) {
  const el = document.getElementById(contenedorId)
  if (!el) return
  el.innerHTML = MONEDAS.map(moneda => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${COLORES[moneda].line};box-shadow:0 0 6px ${COLORES[moneda].line}88"></div>
      <span style="color:${COLORES[moneda].line}">${TASAS_CONFIG[moneda].label}</span>
    </div>
  `).join('')
}
