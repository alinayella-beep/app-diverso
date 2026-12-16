import { useState } from 'react'
import { useStore } from '../lib/store'
import Chat from './Chat'
import Deudas from './Deudas'
import TransferenciaSheet from './TransferenciaSheet'

export default function EntreObras() {
  const { chats, mensajes, movimientos } = useStore()
  const [hoja, setHoja] = useState(null)
  const chat = chats.find((c) => c.tipo === 'entre_obras')
  if (!chat) return <div className="splash">No se encontró el chat entre obras.</div>
  const ids = new Set(mensajes.filter((m) => m.chat_id === chat.id).map((m) => m.id))
  const movs = movimientos.filter((m) => ids.has(m.mensaje_id))

  return (
    <div className="pantalla obra">
      <header className="top">
        <a href="#inicio" className="atras" aria-label="Volver">‹</a>
        <div className="top-titulo">🔁 Entre obras</div>
      </header>
      <section className="panel-deudas">
        <div className="kicker">Lo que se deben las obras</div>
        <Deudas onDevolver={(d) => setHoja({ origen: d.debe, destino: d.a, monto: d.monto, moneda: d.moneda, devolver: true, esDevolucion: true, detalle: '' })} />
      </section>
      <Chat key={chat.id} chat={chat} movs={movs} onMarcar={null} onNuevo={() => setHoja({})} />
      {hoja && <TransferenciaSheet chat={chat} inicial={hoja} onClose={() => setHoja(null)} />}
    </div>
  )
}
