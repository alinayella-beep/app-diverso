// Capa de datos. Funciona de dos maneras:
//  - "demo": todo se guarda en este navegador (para probar sin cuentas)
//  - "supabase": datos compartidos y en tiempo real entre Ali, Nico y Pili
// Se usa Supabase si están definidas VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.
import { useSyncExternalStore } from 'react'
import { createClient } from '@supabase/supabase-js'

const URL_ = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
export const modo = URL_ && KEY ? 'supabase' : 'demo'

let state = { ready: false, user: null, perfiles: {}, obras: [], mensajes: [], movimientos: [], error: null }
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

// ---------------------------------------------------------------- DEMO
// localStorage puede no estar disponible (ej. vista previa embebida): usamos memoria
const mem = {}
const ls = {
  getItem: (k) => { try { return localStorage.getItem(k) } catch { return mem[k] ?? null } },
  setItem: (k, v) => { try { localStorage.setItem(k, v) } catch { mem[k] = v } },
  removeItem: (k) => { try { localStorage.removeItem(k) } catch { delete mem[k] } },
}
const DEMO_KEY = 'diverso-demo-v2'
const DEMO_USER_KEY = 'diverso-demo-user'
const DEMO_PERFILES = {
  ali: { id: 'ali', nombre: 'Ali', rol: 'admin' },
  nico: { id: 'nico', nombre: 'Nico', rol: 'escribano' },
  pili: { id: 'pili', nombre: 'Pili', rol: 'miembro' },
}
function demoSeed() {
  const obras = ['Arribeños', 'Mendoza', 'La Pampa', 'Teodoro', '11 de Septiembre'].map((nombre, i) => ({ id: i + 1, nombre, orden: i + 1 }))
  const t = (minAtras) => new Date(Date.now() - minAtras * 60000).toISOString()
  const mensajes = [
    { id: 1, obra_id: 1, autor_id: 'ali', texto: 'Arranco la caja de Arribeños con lo que hay hoy en la escribanía: US$ 15.000', created_at: t(60 * 26) },
    { id: 2, obra_id: 1, autor_id: 'pili', texto: 'Nico, mañana viene Gómez a dejar la cuota de la unidad 3B', created_at: t(60 * 25) },
    { id: 3, obra_id: 1, autor_id: 'nico', texto: 'Entraron US$ 2.000 de Gómez', created_at: t(90) },
    { id: 4, obra_id: 1, autor_id: 'pili', texto: 'Hay que pagarle al herrero, son 800 dólares', created_at: t(40) },
    { id: 5, obra_id: 1, autor_id: 'nico', texto: 'Listo, pagué 800 usd al herrero', created_at: t(12) },
    { id: 6, obra_id: 2, autor_id: 'nico', texto: 'Entraron 5.000 dólares de la reserva', created_at: t(200) },
    { id: 7, obra_id: 1, autor_id: 'nico', texto: 'Salió US$ 1.200 · Volquetes', created_at: t(5) },
  ]
  const movimientos = [
    { id: 1, obra_id: 1, mensaje_id: 1, tipo: 'ingreso', monto: 15000, moneda: 'USD', detalle: 'Saldo inicial', creado_por: 'ali', created_at: t(60 * 26 - 1), en_lebane: true, anulado: false, confirmado: true, confirmado_por: 'ali', confirmado_at: t(60 * 26 - 1) },
    { id: 2, obra_id: 1, mensaje_id: 3, tipo: 'ingreso', monto: 2000, moneda: 'USD', detalle: 'Cuota Gómez 3B', creado_por: 'ali', created_at: t(85), en_lebane: false, anulado: false, confirmado: true, confirmado_por: 'ali', confirmado_at: t(85) },
    { id: 3, obra_id: 1, mensaje_id: 7, tipo: 'egreso', monto: 1200, moneda: 'USD', detalle: 'Volquetes', creado_por: 'nico', created_at: t(5), en_lebane: false, anulado: false, confirmado: false },
  ]
  return { obras, mensajes, movimientos, perfiles: DEMO_PERFILES }
}
function demoLoad() {
  try { return JSON.parse(ls.getItem(DEMO_KEY)) || demoSeed() } catch { return demoSeed() }
}
function demoSave() {
  const { obras, mensajes, movimientos, perfiles } = state
  ls.setItem(DEMO_KEY, JSON.stringify({ obras, mensajes, movimientos, perfiles }))
}
const nextId = (list) => list.reduce((m, x) => Math.max(m, x.id), 0) + 1

const demo = {
  init() {
    const d = demoLoad()
    const uid = ls.getItem(DEMO_USER_KEY)
    set({ ...d, user: uid ? d.perfiles[uid] : null, ready: true })
    window.addEventListener('storage', (e) => { if (e.key === DEMO_KEY) set(demoLoad()) })
  },
  async login(perfilId) { ls.setItem(DEMO_USER_KEY, perfilId); set({ user: state.perfiles[perfilId] }) },
  async logout() { ls.removeItem(DEMO_USER_KEY); set({ user: null }) },
  async enviarMensaje(obra_id, texto) {
    const row = { id: nextId(state.mensajes), obra_id, autor_id: state.user.id, texto, created_at: new Date().toISOString() }
    set({ mensajes: upsert(state.mensajes, row) }); demoSave()
  },
  async crearMovimiento(mov) {
    const ahora = new Date().toISOString()
    const conf = mov.confirmado ? { confirmado_por: state.user.id, confirmado_at: ahora } : {}
    const row = { confirmado: false, ...mov, ...conf, id: nextId(state.movimientos), creado_por: state.user.id, created_at: ahora, en_lebane: false, anulado: false }
    set({ movimientos: upsert(state.movimientos, row) }); demoSave()
  },
  async enviarMovimiento(obra_id, texto, mov) {
    await this.enviarMensaje(obra_id, texto)
    const msg = state.mensajes[state.mensajes.length - 1]
    await this.crearMovimiento({ ...mov, obra_id, mensaje_id: msg.id, confirmado: false })
  },
  async actualizarMovimiento(id, patch) {
    const old = state.movimientos.find((m) => m.id === id)
    const ahora = new Date().toISOString()
    const extra = {
      ...(patch.anulado ? { anulado_por: state.user.id, anulado_at: ahora } : {}),
      ...(patch.confirmado ? { confirmado_por: state.user.id, confirmado_at: ahora } : {}),
    }
    set({ movimientos: upsert(state.movimientos, { ...old, ...patch, ...extra }) }); demoSave()
  },
  reiniciarDemo() { ls.removeItem(DEMO_KEY); set(demoSeed()) },
}

// ------------------------------------------------------------ SUPABASE
const sb = modo === 'supabase' ? createClient(URL_, KEY) : null

async function cargarPerfiles() {
  const { data } = await sb.from('perfiles').select('*')
  set({ perfiles: Object.fromEntries((data || []).map((p) => [p.id, p])) })
}

async function cargarTodo(userId) {
  const [perfiles, obras, mensajes, movimientos] = await Promise.all([
    sb.from('perfiles').select('*'),
    sb.from('obras').select('*').eq('archivada', false).order('orden'),
    sb.from('mensajes').select('*').order('created_at', { ascending: false }).limit(3000),
    sb.from('movimientos').select('*').order('created_at'),
  ])
  const err = [perfiles, obras, mensajes, movimientos].find((r) => r.error)?.error
  if (err) return set({ error: err.message, ready: true })
  const pmap = Object.fromEntries(perfiles.data.map((p) => [p.id, p]))
  set({
    perfiles: pmap,
    user: pmap[userId] || { id: userId, nombre: '...' },
    obras: obras.data,
    mensajes: mensajes.data.reverse(),
    movimientos: movimientos.data,
    ready: true,
    error: null,
  })
}

let canal = null
function escucharCambios() {
  canal?.unsubscribe()
  canal = sb.channel('cambios')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensajes' }, ({ new: row }) => {
      if (!state.perfiles[row.autor_id]) cargarPerfiles()
      set({ mensajes: upsert(state.mensajes, row) })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'movimientos' }, ({ new: row }) => {
      if (row?.id) set({ movimientos: upsert(state.movimientos, row) })
    })
    .subscribe()
}

const remoto = {
  async init() {
    const { data } = await sb.auth.getSession()
    if (data.session) { await cargarTodo(data.session.user.id); escucharCambios() } else set({ ready: true })
    sb.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') { canal?.unsubscribe(); set({ user: null, mensajes: [], movimientos: [] }) }
    })
    // Al volver a la app (ej. desde el celu bloqueado) recargamos por si se perdió algo
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.user) cargarTodo(state.user.id)
    })
  },
  async login(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Mail o contraseña incorrectos' : error.message)
    await cargarTodo(data.user.id); escucharCambios()
  },
  async logout() { await sb.auth.signOut() },
  async enviarMensaje(obra_id, texto) {
    const { data, error } = await sb.from('mensajes').insert({ obra_id, texto }).select().single()
    if (error) throw error
    set({ mensajes: upsert(state.mensajes, data) })
  },
  async crearMovimiento(mov) {
    const { data, error } = await sb.from('movimientos').insert(mov).select().single()
    if (error) throw error
    set({ movimientos: upsert(state.movimientos, data) })
  },
  async enviarMovimiento(obra_id, texto, mov) {
    const { data: msg, error } = await sb.from('mensajes').insert({ obra_id, texto }).select().single()
    if (error) throw error
    set({ mensajes: upsert(state.mensajes, msg) })
    await this.crearMovimiento({ ...mov, obra_id, mensaje_id: msg.id, confirmado: false })
  },
  async actualizarMovimiento(id, patch) {
    const { data, error } = await sb.from('movimientos').update(patch).eq('id', id).select().single()
    if (error) throw error
    set({ movimientos: upsert(state.movimientos, data) })
  },
}

export const api = modo === 'supabase' ? remoto : demo
