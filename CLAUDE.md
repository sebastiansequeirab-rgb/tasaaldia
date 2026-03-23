# VENEX

App de tasas de cambio para Venezuela. Muestra USD, EUR y USDT en tiempo real desde Supabase BCV, con gráficos históricos, calculadora y autenticación de usuarios.

## Stack

- HTML + CSS + JS vanilla (sin frameworks, sin bundler)
- Supabase JS v2 — datos en vivo + auth
- Chart.js — gráficos históricos
- Netlify — deploy (desde carpeta raíz)

## Estructura del proyecto

```
venex/
├── index.html          # landing / login
├── app.html            # app principal (requiere sesión)
├── assets/
│   └── logo.svg
├── css/
│   └── main.css
├── js/
│   ├── supabase.js     # cliente + config
│   ├── auth.js         # login, registro, sesión
│   ├── tasas.js        # fetch tasas_bcv + historial
│   ├── graficos.js     # Chart.js
│   └── calculadora.js  # lógica de conversión
├── netlify.toml        # redirects para SPA
└── CLAUDE.md
```

## Comandos

```bash
# Desarrollo local
npx live-server --port=3000

# Deploy a Netlify
netlify deploy --prod --dir=.
```

## Credenciales Supabase

```js
// js/supabase.js
const SUPABASE_URL = "https://yhbkwhdaorposeorduqm.supabase.co"
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InloYmt3aGRhb3Jwb3Nlb3JkdXFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5NDY5MTQsImV4cCI6MjA4OTUyMjkxNH0.-WAwpwQ0iCKfHwcgq5JXUrjBlVRMiROUxPWNXc148pk"
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
```

## Base de datos (Supabase)

### `tasas_bcv` — tasas actuales
| col | tipo | notas |
|---|---|---|
| moneda | text PK | "USD", "EUR", "USDT" |
| tasa | numeric | valor en VES |
| updated_at | timestamptz | |

### `historial_tasas` — historial
| col | tipo | notas |
|---|---|---|
| id | int8 | |
| moneda | text | "USD", "EUR", "USDT" |
| tasa | numeric | |
| registrado_en | timestamp | |

### `texto_agente` — análisis IA
| col | tipo | notas |
|---|---|---|
| id | int4 | usar fila id=1 |
| contenido | text | texto generado por IA |
| updated_at | timestamptz | |

### Auth — tabla `profiles` (crear en Supabase)
```sql
create table profiles (
  id uuid references auth.users on delete cascade,
  nombre text,
  plan text default 'free',
  created_at timestamptz default now(),
  primary key (id)
);

create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, nombre)
  values (new.id, new.raw_user_meta_data->>'nombre');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

## Sistema de autenticación

Usar Supabase Auth (email + password). Todo en `js/auth.js`.

```js
// Registro
await supabase.auth.signUp({ email, password, options: { data: { nombre } } })

// Login
await supabase.auth.signInWithPassword({ email, password })

// Logout
await supabase.auth.signOut()

// Guardia de ruta en app.html
const { data: { session } } = await supabase.auth.getSession()
if (!session) window.location.href = '/index.html'

// Listener global
supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') window.location.href = '/index.html'
})
```

`index.html`: si hay sesión activa al cargar → redirigir a `app.html`.
`app.html`: si NO hay sesión al cargar → redirigir a `index.html`.

## Design Tokens

```css
:root {
  --bg: #0a0a0a;
  --bg-card: #111111;
  --border: #1e1e1e;
  --accent: #00ffb3;
  --text: #ffffff;
  --text-muted: #888888;
  --danger: #ff4444;
  --radius: 16px;
  --font: 'Inter', sans-serif;
}
```

## Pantallas

### `index.html` — Landing + Auth
- Logo VENEX centrado, tagline, fondo `--bg`
- Botón "REGISTRARSE" (blanco relleno) y "INICIAR SESIÓN" (outline)
- Modal para cada formulario — sin redirección a otra página
- Referencia: `designs/screen1-login.png`

### `app.html` — App principal
Navbar inferior fija, 4 tabs: **Tasas · Gráficos · Calculadora · Perfil**
Tab activo en `--accent`, inactivos en `#444`.

**Tab Tasas**
- Fetch `tasas_bcv` al cargar + auto-refresh 60s
- Tarjeta USD/EUR: label "REFERENCIA OFICIAL", tasa blanca
- Tarjeta USDT: badge [P2P] turquesa, tasa en `--accent`
- Sección Análisis IA: campo `contenido` de `texto_agente` id=1
- Referencia: `designs/screen2-tasas.png`

**Tab Gráficos**
- Chart.js `line`, fondo oscuro, grid `#1e1e1e`, sin puntos
- Gráfico 7d y 30d de `historial_tasas`
- Colores: USD `#4dabf7` · EUR `#ffd43b` · USDT `#00ffb3`
- Referencia: `designs/screen3-graficos.png`

**Tab Calculadora**
- Input VES → USDT en tiempo real (evento `input`)
- `usdt = parseFloat(ves) / tasa_USDT`
- Badge `+X.XX% VS BCV` comparando tasa USDT vs USD
- Referencia: `designs/screen4-calculadora.png`

**Tab Perfil**
- Nombre + email desde `supabase.auth.getUser()`
- Plan desde tabla `profiles`
- Filas visuales: Cuenta / Seguridad / Preferencias / Soporte
- Botón "Cerrar Sesión" → `supabase.auth.signOut()`
- Referencia: `designs/screen5-perfil.png`

## Netlify

```toml
# netlify.toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

En Supabase → Authentication → URL Configuration:
- Site URL: `https://tu-proyecto.netlify.app`
- Redirect URLs: `https://tu-proyecto.netlify.app/**`

## Convenciones

- `type="module"` en todos los scripts, usar `import/export`
- Siempre `async/await`, nunca `.then()` chains
- Números: `tasa.toFixed(2)` · montos: `Intl.NumberFormat('es-VE').format(n)`
- Spinner: CSS puro `@keyframes spin`, color `--accent`
- Errores: mostrar en DOM, nunca solo `console.error`
- Sin `alert()`, sin jQuery, sin frameworks, sin npm para frontend
