import { supabase } from './supabase.js'

/* ─── Registro ───────────────────────────────────── */
export async function registrar(nombre, email, password) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { nombre },
      emailRedirectTo: 'https://tutasavzla.netlify.app/auth/callback'
    }
  })
  if (error) throw error
  return data
}

/* ─── Login ──────────────────────────────────────── */
export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

/* ─── Logout ─────────────────────────────────────── */
export async function logout() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

/* ─── Obtener sesión ─────────────────────────────── */
export async function getSesion() {
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

/* ─── Obtener usuario actual ─────────────────────── */
export async function getUsuario() {
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

/* ─── Obtener perfil desde tabla profiles ────────── */
export async function getPerfil(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('nombre, plan, avatar_url')
    .eq('id', userId)
    .single()
  if (error) return null
  return data
}

/* ─── Subir avatar a Storage ─────────────────────── */
export async function uploadAvatar(userId, file) {
  const ext = file.name.split('.').pop() || 'jpg'
  const path = `${userId}/avatar.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, file, { upsert: true, contentType: file.type })

  if (uploadError) throw uploadError

  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  const url = data.publicUrl

  const { error: dbError } = await supabase
    .from('profiles')
    .update({ avatar_url: url })
    .eq('id', userId)

  if (dbError) throw dbError
  return url
}

/* ─── Guardia de ruta para app.html ──────────────── */
export async function guardaRutaApp() {
  const session = await getSesion()
  if (!session) {
    window.location.href = '/index.html'
    return null
  }
  // Escuchar cierre de sesión
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') window.location.href = '/index.html'
  })
  return session
}

/* ─── Guardia de ruta para index.html ────────────── */
export async function guardaRutaIndex() {
  const session = await getSesion()
  if (session) {
    window.location.href = '/app.html'
  }
}
