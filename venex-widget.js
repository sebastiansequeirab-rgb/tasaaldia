// ╔══════════════════════════════════════════════════╗
// ║           VENEX Widget — Scriptable             ║
// ║   Tasas de cambio Venezuela · small & medium    ║
// ╚══════════════════════════════════════════════════╝
//  Pega este archivo en Scriptable y agrégalo al Home Screen

const SUPABASE_URL = "https://yhbkwhdaorposeorduqm.supabase.co"
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InloYmt3aGRhb3Jwb3Nlb3JkdXFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5NDY5MTQsImV4cCI6MjA4OTUyMjkxNH0.-WAwpwQ0iCKfHwcgq5JXUrjBlVRMiROUxPWNXc148pk"

// ── Paleta de colores ─────────────────────────────
const BG         = new Color("#0D0D0D")
const C_WHITE    = new Color("#FFFFFF")
const C_GRAY     = new Color("#555555")
const C_MUTED    = new Color("#888888")
const C_SEP      = new Color("#1E2030")
const C_USDT     = new Color("#39FF14")   // neon green
const C_EUR      = new Color("#4D9FFF")   // azul cyan (igual a la app)
const C_USD      = new Color("#22C55E")   // verde normal

// ── Fetch tasas desde Supabase REST API ───────────
async function fetchTasas() {
  const url = `${SUPABASE_URL}/rest/v1/tasas_bcv?select=moneda,tasa,updated_at`
  const req = new Request(url)
  req.headers = {
    "apikey": SUPABASE_KEY,
    "Authorization": `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json"
  }
  const data = await req.loadJSON()
  const map = {}
  for (const row of data) map[row.moneda] = row
  return map
}

// ── Formatear número con 2 decimales ─────────────
function fmt(val) {
  return Number(val || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
}

// ── Construir widget ──────────────────────────────
function buildWidget(tasas, family) {
  const small = family === "small"

  const w = new ListWidget()
  w.backgroundColor = BG
  w.setPadding(
    small ? 12 : 14,
    small ? 14 : 16,
    small ? 12 : 14,
    small ? 14 : 16
  )

  const usdt = tasas["USDT"] || {}
  const eur  = tasas["EUR"]  || {}
  const usd  = tasas["USD"]  || {}

  // ── Header: VENEX + hora ─────────────────────────
  const header = w.addStack()
  header.layoutHorizontally()
  header.centerAlignContent()

  const titleEl = header.addText("VENEX")
  titleEl.font = Font.boldSystemFont(small ? 10 : 12)
  titleEl.textColor = C_WHITE

  header.addSpacer()

  // Indicador "en vivo" — punto verde + label
  const liveStack = header.addStack()
  liveStack.layoutHorizontally()
  liveStack.centerAlignContent()
  liveStack.spacing = 4

  const dotEl = liveStack.addText("●")
  dotEl.font = Font.systemFont(small ? 7 : 8)
  dotEl.textColor = C_USDT

  const liveEl = liveStack.addText("EN VIVO")
  liveEl.font = Font.boldSystemFont(small ? 7 : 8)
  liveEl.textColor = C_USDT

  w.addSpacer(small ? 8 : 10)

  // ── Filas de tasas ───────────────────────────────
  const filas = [
    { sym: "₮", label: "USDT P2P",  tasa: usdt.tasa, color: C_USDT },
    { sym: "€", label: "Euro BCV",  tasa: eur.tasa,  color: C_EUR  },
    { sym: "$", label: "Dólar BCV", tasa: usd.tasa,  color: C_USD  },
  ]

  for (let i = 0; i < filas.length; i++) {
    const f = filas[i]

    // Separador entre filas
    if (i > 0) {
      const sep = w.addStack()
      sep.size = new Size(0, 1)
      sep.backgroundColor = C_SEP
      w.addSpacer(small ? 6 : 8)
    }

    // Fila horizontal
    const row = w.addStack()
    row.layoutHorizontally()
    row.centerAlignContent()

    // Símbolo de moneda
    const symEl = row.addText(f.sym)
    symEl.font = Font.boldSystemFont(small ? 12 : 15)
    symEl.textColor = f.color
    row.addSpacer(small ? 5 : 7)

    // Nombre
    const lblEl = row.addText(f.label)
    lblEl.font = Font.systemFont(small ? 9 : 11)
    lblEl.textColor = C_MUTED
    lblEl.lineLimit = 1
    row.addSpacer()

    // Precio + "VES"
    const priceStack = row.addStack()
    priceStack.layoutHorizontally()
    priceStack.bottomAlignContent()

    const priceEl = priceStack.addText(fmt(f.tasa))
    priceEl.font = Font.boldSystemFont(small ? 13 : 17)
    priceEl.textColor = f.color

    priceStack.addSpacer(2)

    const vesEl = priceStack.addText("VES")
    vesEl.font = Font.systemFont(small ? 7 : 9)
    vesEl.textColor = C_GRAY

    if (i < filas.length - 1) {
      w.addSpacer(small ? 6 : 8)
    }
  }

  w.addSpacer()

  // Próximo refresh: 30 minutos
  const next = new Date()
  next.setMinutes(next.getMinutes() + 30)
  w.refreshAfterDate = next

  return w
}

// ── Main ──────────────────────────────────────────
let tasas = {}
try {
  tasas = await fetchTasas()
} catch (e) {
  console.error("VENEX Widget — error al cargar tasas: " + e.message)
}

const family = config.widgetFamily ?? "medium"
const widget = buildWidget(tasas, family)

if (config.runsInWidget) {
  Script.setWidget(widget)
} else {
  // Vista previa dentro de Scriptable
  if (family === "small") {
    await widget.presentSmall()
  } else {
    await widget.presentMedium()
  }
}

Script.complete()
