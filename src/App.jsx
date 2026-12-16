import { useEffect, useState } from 'react'
import { api, modo, useStore } from './lib/store'
import Login from './components/Login'
import Inicio from './components/Inicio'
import Obra from './components/Obra'

// Rutas simples con # para que el botón "atrás" del celular funcione
function useRuta() {
  const leer = () => {
    const [, seccion, id, tab] = window.location.hash.split('/')
    return seccion === 'obra' ? { obraId: Number(id), tab: tab || 'chat' } : {}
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

  const obra = s.obras.find((o) => o.id === ruta.obraId)
  return (
    <>
      {modo === 'demo' && <div className="demo-banner">Modo prueba: los datos quedan solo en este navegador</div>}
      {obra ? <Obra obra={obra} tab={ruta.tab} /> : <Inicio />}
    </>
  )
}
