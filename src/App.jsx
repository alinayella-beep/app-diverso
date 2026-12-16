import { useEffect, useState } from 'react'
import { api, modo, useStore } from './lib/store'
import Login from './components/Login'
import Inicio from './components/Inicio'
import Obra from './components/Obra'
import Equipo from './components/Equipo'
import Espera from './components/Espera'
import EntreObras from './components/EntreObras'

// Rutas simples con # para que el botón "atrás" del celular funcione:
// #inicio · #equipo · #obra-1 (chat general) · #obra-1-chat-6 (chat privado) · #obra-1-caja
function useRuta() {
  const leer = () => {
    const h = window.location.hash
    if (h === '#equipo') return { equipo: true }
    if (h === '#entre-obras') return { entreObras: true }
    const m = h.match(/^#obra-(\d+)(?:-(caja)|-chat-(\d+))?$/)
    return m ? { obraId: Number(m[1]), tab: m[2] ? 'caja' : 'chat', chatId: m[3] ? Number(m[3]) : null } : {}
  }
  const [ruta, setRuta] = useState(leer)
  useEffect(() => {
    const f = () => setRuta(leer())
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return ruta
}

export default function App() {
  const s = useStore()
  const ruta = useRuta()
  useEffect(() => { api.init() }, [])

  if (!s.ready) return <div className="splash">Cargando…</div>
  if (!s.user) return <Login />
  if (s.error) return <div className="splash">Hubo un problema: {s.error}</div>
  if (s.user.estado !== 'activo') return <Espera />

  const obra = s.obras.find((o) => o.id === ruta.obraId)
  let pantalla = <Inicio />
  if (ruta.equipo && s.user.rol === 'admin') pantalla = <Equipo />
  else if (ruta.entreObras) pantalla = <EntreObras />
  else if (obra) pantalla = <Obra obra={obra} tab={ruta.tab} chatId={ruta.chatId} />
  return (
    <>
      {modo === 'demo' && <div className="demo-banner">Modo prueba: los datos quedan solo en este navegador</div>}
      {pantalla}
    </>
  )
}
