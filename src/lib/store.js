// Capa de datos. Funciona de dos maneras:
//  - "demo": todo se guarda en este navegador (para probar sin cuentas)
//  - "supabase": datos compartidos y en tiempo real entre todo el equipo
// Se usa Supabase si están definidas VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.
import { useSyncExternalStore } from 'react'
import { createClient } from '@supabase/supabase-js'

const URL_ = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
export const modo = URL_ && KEY ? 'supabase' : 'demo'

const VACIO = { perfiles: {}, obras: [], obraMiembros: [], chats: [], chatMiembros: [], mensajes: [], movimientos: [] }
let state = { ready: false, user: null, error: null, ...VACIO }
const listeners = new Set()
function set(patch) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
export function useStore() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )
}

const byFecha = (a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id)
function upsert(list, row) {
  const i = list.findIndex((x) => x.id === row.id)
  if (i === -1) return [...list, row].sort(byFecha)
  const copy = list.slice(); copy[i] = row; return copy
}

// Chats que ve una persona dentro de una obra
export function chatsVisibles(s, obraId) {
  return s.chats.filter((c) => c.obra_id === obraId && (
    c.tipo === 'general' || c.creado_por === s.user.id ||
    s.chatMiembros.some((m) => m.chat_id === c.id && m.perfil_id === s.user.id)))
}
export function miembrosDeChat(s, chat) {
  if (chat.tipo === 'general') return s.obraMiembros.filter((m) => m.obra_id === chat.obra_id).map((m) => m.perfil_id)
  return s.chatMiembros.filter((m) => m.chat_id === chat.id).map((m) => m.perfil_id)
}
export function nombreChat(s, chat) {
  if (chat.tipo === 'general') return 'General'
  if (chat.nombre) return chat.nombre
  const otros = miembrosDeChat(s, chat).filter((id) => id !== s.user.id).map((id) => s.perfiles[id]?.nombre ?? '?')
  return otros.join(', ') || 'Privado'
}

// ---------------------------------------------------------------- DEMO
// localStorage puede no estar disponible (ej. vista previa embebida): usamos memoria
const mem = {}
const ls = {
  getItem: (k) => { try { return localStorage.getItem(k) } catch { return mem[k] ?? null } },
  setItem: (k, v) => { try { localStorage.setItem(k, v) } catch { mem[k] = v } },
  removeItem: (k) => { try { localStorage.removeItem(k) } catch { delete mem[k] } },
}
const DEMO_KEY = 'diverso-demo-v5'
const DEMO_USER_KEY = 'diverso-demo-user-v3'

function demoSeed() {
  const t = (minAtras) => new Date(Date.now() - minAtras * 60000).toISOString()
  const perfiles = {
    ali: { id: 'ali', nombre: 'Ali', email: 'ali@diverso.com', rol: 'admin', estado: 'activo' },
    nico: { id: 'nico', nombre: 'Nico', email: 'nico@escribania.com', rol: 'miembro', estado: 'activo' },
    pili: { id: 'pili', nombre: 'Pili', email: 'pili@diverso.com', rol: 'admin', estado: 'activo' },
    juan: { id: 'juan', nombre: 'Juan (ejemplo)', email: 'juan@gmail.com', rol: 'miembro', estado: 'pendiente', created_at: t(30) },
  }
  const obras = ['Arribeños', 'Mendoza', 'La Pampa', 'Teodoro', '11 de Septiembre'].map((nombre, i) => ({ id: i + 1, nombre, orden: i + 1 }))
  const obraMiembros = obras.flatMap((o) => ['ali', 'nico', 'pili'].map((p) => ({ obra_id: o.id, perfil_id: p })))
  const chats = [
    ...obras.map((o) => ({ id: o.id, obra_id: o.id, tipo: 'general', nombre: 'General', creado_por: null, created_at: t(60 * 48) })),
    { id: 6, obra_id: 1, tipo: 'privado', nombre: null, creado_por: 'ali', created_at: t(60 * 20) },
  ]
  const chatMiembros = [{ chat_id: 6, perfil_id: 'ali' }, { chat_id: 6, perfil_id: 'nico' }]
  const m = (id, chat_id, autor_id, texto, min) => ({ id, chat_id, obra_id: chats.find((c) => c.id === chat_id).obra_id, autor_id, texto, created_at: t(min) })
  const mensajes = [
    m(1, 1, 'ali', 'Saldo inicial de la caja: US$ 15.000', 60 * 26),
    m(2, 1, 'pili', 'Nico, mañana viene Gómez a dejar la cuota de la unidad 3B', 60 * 25),
    m(3, 1, 'nico', 'Entraron US$ 2.000 de Gómez', 90),
    m(4, 1, 'pili', 'Hay que pagarle al herrero, son 800 dólares', 40),
    m(5, 1, 'nico', 'Listo, pagué 800 usd al herrero', 12),
    m(6, 2, 'nico', 'Entraron 5.000 dólares de la reserva', 200),
    m(7, 1, 'nico', 'Salió US$ 1.200 · Volquetes', 5),
    m(8, 6, 'ali', 'Nico, esto queda entre nosotros: ¿cuánto le debemos al estudio por los honorarios?', 60 * 19),
    m(9, 6, 'nico', 'Son US$ 600, te lo paso la semana que viene', 60 * 18),
  ]
  const mov = (id, mensaje_id, tipo, monto, detalle, por, min, extra = {}) => ({ id, obra_id: 1, mensaje_id, tipo, monto, moneda: 'USD', detalle, creado_por: por, created_at: t(min), en_lebane: false, anulado: false, confirmado: true, confirmado_por: 'ali', confirmado_at: t(min), ...extra })
  const movimientos = [
    mov(1, 1, 'ingreso', 15000, 'Saldo inicial', 'ali', 60 * 26 - 1, { en_lebane: true, ajuste: true }),
    mov(2, 3, 'ingreso', 2000, 'Cuota Gómez 3B', 'ali', 85),
    mov(3, 7, 'egreso', 1200, 'Volquetes', 'nico', 5, { confirmado: false, confirmado_por: null, confirmado_at: null }),
  ]
  return { perfiles, obras, obraMiembros, chats, chatMiembros, mensajes, movimientos }
}

let db = null
function demoLoad() {
  try { return JSON.parse(ls.getItem(DEMO_KEY)) || demoSeed() } catch { return demoSeed() }
}
function demoSave() { ls.setItem(DEMO_KEY, JSON.stringify(db)) }
const nextId = (list) => list.reduce((m, x) => Math.max(m, typeof x.id === 'number' ? x.id : 0), 0) + 1

// Simula los permisos de la base: cada uno ve solo sus obras y sus chats
function demoVista() {
  const uid = ls.getItem(DEMO_USER_KEY)
  const user = uid && db.perfiles[uid]
  if (!user) return set({ ...VACIO, perfiles: db.perfiles, user: null, ready: true })
  if (user.estado !== 'activo') return set({ ...VACIO, perfiles: { [uid]: user }, user, ready: true })
  const admin = user.rol === 'admin'
  const misObras = new Set(db.obraMiembros.filter((m) => admin || m.perfil_id === uid).map((m) => m.obra_id))
  const parcial = { user, chats: db.chats, chatMiembros: db.chatMiembros }
  const chats = db.chats.filter((c) => misObras.has(c.obra_id) && chatsVisibles(parcial, c.obra_id).includes(c))
  const chatIds = new Set(chats.map((c) => c.id))
  set({
    user,
    ready: true,
    perfiles: db.perfiles,
    obras: db.obras.filter((o) => misObras.has(o.id)),
    obraMiembros: db.obraMiembros.filter((m) => admin || misObras.has(m.obra_id)),
    chats,
    chatMiembros: db.chatMiembros.filter((m) => chatIds.has(m.chat_id)),
    mensajes: db.mensajes.filter((m) => chatIds.has(m.chat_id)),
    movimientos: db.movimientos.filter((m) => misObras.has(m.obra_id)),
  })
}
function demoCambio(fn) { fn(db); demoSave(); demoVista() }

const demo = {
  init() {
    db = demoLoad()
    demoVista()
    window.addEventListener('storage', (e) => { if (e.key === DEMO_KEY) { db = demoLoad(); demoVista() } })
  },
  async login(perfilId) { ls.setItem(DEMO_USER_KEY, perfilId); demoVista() },
  async logout() { ls.removeItem(DEMO_USER_KEY); demoVista() },
  async registrarse(nombre, email) {
    const id = 'u' + Date.now()
    demoCambio((d) => { d.perfiles[id] = { id, nombre, email, rol: 'miembro', estado: 'pendiente', created_at: new Date().toISOString() } })
    ls.setItem(DEMO_USER_KEY, id); demoVista()
    return { sesion: true }
  },
  async enviarMensaje(chat, texto) {
    let row
    demoCambio((d) => {
      row = { id: nextId(d.mensajes), chat_id: chat.id, obra_id: chat.obra_id, autor_id: state.user.id, texto, created_at: new Date().toISOString() }
      d.mensajes = upsert(d.mensajes, row)
    })
    return row
  },
  async crearMovimiento(mov) {
    const ahora = new Date().toISOString()
    const conf = mov.confirmado ? { confirmado_por: state.user.id, confirmado_at: ahora } : {}
    demoCambio((d) => {
      const row = { confirmado: false, ...mov, ...conf, id: nextId(d.movimientos), creado_por: state.user.id, created_at: ahora, en_lebane: false, anulado: false }
      d.movimientos = upsert(d.movimientos, row)
    })
  },
  async enviarMovimiento(chat, texto, mov) {
    const msg = await this.enviarMensaje(chat, texto)
    await this.crearMovimiento({ ...mov, obra_id: chat.obra_id, mensaje_id: msg.id, confirmado: false })
  },
  // "Contar la caja": se carga cuánto hay de verdad y se guarda la diferencia como ajuste, ya aplicado
  async ajustarCaja(chat, texto, mov) {
    const msg = await this.enviarMensaje(chat, texto)
    await this.crearMovimiento({ ...mov, obra_id: chat.obra_id, mensaje_id: msg.id, confirmado: true, ajuste: true })
  },
  async actualizarMovimiento(id, patch) {
    const ahora = new Date().toISOString()
    const extra = {
      ...(patch.anulado ? { anulado_por: state.user.id, anulado_at: ahora } : {}),
      ...(patch.confirmado ? { confirmado_por: state.user.id, confirmado_at: ahora } : {}),
    }
    demoCambio((d) => {
      const old = d.movimientos.find((m) => m.id === id)
      d.movimientos = upsert(d.movimientos, { ...old, ...patch, ...extra })
    })
  },
  async crearChat(obraId, nombre, miembros) {
    let chat
    demoCambio((d) => {
      chat = { id: nextId(d.chats), obra_id: obraId, tipo: 'privado', nombre: nombre || null, creado_por: state.user.id, created_at: new Date().toISOString() }
      d.chats.push(chat)
      for (const p of new Set([state.user.id, ...miembros])) d.chatMiembros.push({ chat_id: chat.id, perfil_id: p })
    })
    return chat
  },
  async guardarPersona(perfilId, { estado, obras, rol }) {
    demoCambio((d) => {
      if (estado) d.perfiles[perfilId] = { ...d.perfiles[perfilId], estado }
      if (rol) d.perfiles[perfilId] = { ...d.perfiles[perfilId], rol }
      if (obras) {
        d.obraMiembros = d.obraMiembros.filter((m) => m.perfil_id !== perfilId)
        for (const o of obras) d.obraMiembros.push({ obra_id: o, perfil_id: perfilId })
      }
    })
  },
  async recargar() { demoVista() },
  reiniciarDemo() { ls.removeItem(DEMO_KEY); ls.removeItem(DEMO_USER_KEY); db = demoSeed(); demoVista() },
}

// ------------------------------------------------------------ SUPABASE
const sb = modo === 'supabase' ? createClient(URL_, KEY) : null
let userId = null

async function cargarTodo() {
  const { data: yo, error: e1 } = await sb.from('perfiles').select('*').eq('id', userId).single()
  if (e1) return set({ error: e1.message, ready: true })
  if (yo.estado !== 'activo') return set({ ...VACIO, perfiles: { [yo.id]: yo }, user: yo, ready: true, error: null })
  const rs = await Promise.all([
    sb.from('perfiles').select('*'),
    sb.from('obras').select('*').eq('archivada', false).order('orden'),
    sb.from('obra_miembros').select('*'),
    sb.from('chats').select('*').order('created_at'),
    sb.from('chat_miembros').select('*'),
    sb.from('mensajes').select('*').order('created_at', { ascending: false }).limit(5000),
    sb.from('movimientos').select('*').order('created_at'),
  ])
  const err = rs.find((r) => r.error)?.error
  if (err) return set({ error: err.message, ready: true })
  const [perfiles, obras, obraMiembros, chats, chatMiembros, mensajes, movimientos] = rs.map((r) => r.data)
  set({
    perfiles: Object.fromEntries(perfiles.map((p) => [p.id, p])),
    user: yo, obras, obraMiembros, chats, chatMiembros,
    mensajes: mensajes.reverse(), movimientos,
    ready: true, error: null,
  })
}

let canal = null
function escucharCambios() {
  canal?.unsubscribe()
  let espera = null
  const recargarPronto = () => { clearTimeout(espera); espera = setTimeout(cargarTodo, 300) }
  canal = sb.channel('cambios')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensajes' }, ({ new: row }) => {
      if (!state.chats.some((c) => c.id === row.chat_id)) return recargarPronto()
      set({ mensajes: upsert(state.mensajes, row) })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'movimientos' }, ({ new: row }) => {
      if (row?.id) set({ movimientos: upsert(state.movimientos, row) })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, recargarPronto)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_miembros' }, recargarPronto)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'perfiles' }, recargarPronto)
    .subscribe()
}

async function entrar(id) { userId = id; await cargarTodo(); escucharCambios() }

const remoto = {
  async init() {
    const { data } = await sb.auth.getSession()
    if (data.session) await entrar(data.session.user.id); else set({ ready: true })
    sb.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') { canal?.unsubscribe(); userId = null; set({ ...VACIO, user: null }) }
    })
    // Al volver a la app (ej. desde el celu bloqueado) recargamos por si se perdió algo
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && userId) cargarTodo()
    })
  },
  async login(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Mail o contraseña incorrectos' : error.message)
    await entrar(data.user.id)
  },
  async registrarse(nombre, email, password) {
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { nombre } } })
    if (error) throw new Error(error.message.includes('already') ? 'Ya hay una cuenta con ese mail' : error.message)
    if (data.session) { await entrar(data.user.id); return { sesion: true } }
    return { sesion: false } // hay que confirmar el mail
  },
  async logout() { await sb.auth.signOut() },
  async enviarMensaje(chat, texto) {
    const { data, error } = await sb.from('mensajes').insert({ chat_id: chat.id, obra_id: chat.obra_id, texto }).select().single()
    if (error) throw error
    set({ mensajes: upsert(state.mensajes, data) })
    return data
  },
  async crearMovimiento(mov) {
    const { data, error } = await sb.from('movimientos').insert(mov).select().single()
    if (error) throw error
    set({ movimientos: upsert(state.movimientos, data) })
  },
  async enviarMovimiento(chat, texto, mov) {
    const msg = await this.enviarMensaje(chat, texto)
    await this.crearMovimiento({ ...mov, obra_id: chat.obra_id, mensaje_id: msg.id, confirmado: false })
  },
  // "Contar la caja": se carga cuánto hay de verdad y se guarda la diferencia como ajuste, ya aplicado
  async ajustarCaja(chat, texto, mov) {
    const msg = await this.enviarMensaje(chat, texto)
    await this.crearMovimiento({ ...mov, obra_id: chat.obra_id, mensaje_id: msg.id, confirmado: true, ajuste: true })
  },
  async actualizarMovimiento(id, patch) {
    const { data, error } = await sb.from('movimientos').update(patch).eq('id', id).select().single()
    if (error) throw error
    set({ movimientos: upsert(state.movimientos, data) })
  },
  async crearChat(obraId, nombre, miembros) {
    const { data: chat, error } = await sb.from('chats').insert({ obra_id: obraId, tipo: 'privado', nombre: nombre || null }).select().single()
    if (error) throw error
    const filas = [...new Set([userId, ...miembros])].map((p) => ({ chat_id: chat.id, perfil_id: p }))
    const { error: e2 } = await sb.from('chat_miembros').insert(filas)
    if (e2) throw e2
    await cargarTodo()
    return chat
  },
  async guardarPersona(perfilId, { estado, obras, rol }) {
    if (estado || rol) {
      const { error } = await sb.from('perfiles').update({ ...(estado && { estado }), ...(rol && { rol }) }).eq('id', perfilId)
      if (error) throw error
    }
    if (obras) {
      const { error } = await sb.from('obra_miembros').delete().eq('perfil_id', perfilId)
      if (error) throw error
      if (obras.length) {
        const { error: e2 } = await sb.from('obra_miembros').insert(obras.map((o) => ({ obra_id: o, perfil_id: perfilId })))
        if (e2) throw e2
      }
    }
    await cargarTodo()
  },
  async recargar() { if (userId) await cargarTodo() },
}

export const api = modo === 'supabase' ? remoto : demo
