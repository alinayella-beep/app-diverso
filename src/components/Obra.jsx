import { useState } from 'react'
import { useStore, chatsVisibles, nombreChat, miembrosDeChat } from '../lib/store'
import { saldos } from '../lib/format'
import Saldo from './Saldo'
import Chat from './Chat'
import Caja from './Caja'
import MovimientoSheet from './MovimientoSheet'
import NuevoChat from './NuevoChat'
import AjusteSheet from './AjusteSheet'

export default function Obra({ obra, tab, chatId }) {
  const s = useStore()
  const { movimientos, mensajes, perfiles } = s
  const [hoja, setHoja] = useState(null) // { mensaje? } cuando se está cargando un movimiento
  const [nuevoChat, setNuevoChat] = useState(false)
  const [ajuste, setAjuste] = useState(false)
  const movs = movimientos.filter((m) => m.obra_id === obra.id)
  const vivos = movs.filter((m) => !m.anulado)
  const pendientes = vivos.filter((m) => m.confirmado && !m.en_lebane).length
  const chats = chatsVisibles(s, obra.id)
  const general = chats.find((c) => c.tipo === 'general')
  const chat = chats.find((c) => c.id === chatId) || general
  const msgIds = new Set(mensajes.filter((m) => m.chat_id === chat?.id).map((m) => m.id))
  const porAplicarEn = (c) => {
    const ids = new Set(mensajes.filter((m) => m.chat_id === c.id).map((m) => m.id))
    return vivos.filter((v) => !v.confirmado && ids.has(v.mensaje_id)).length
  }
  const porAplicar = vivos.filter((m) => !m.confirmado).length
  const rutaChat = (c) => (c.tipo === 'general' ? `#obra-${obra.id}` : `#obra-${obra.id}-chat-${c.id}`)
  const cerrarHoja = (enviado) => {
    setHoja(null)
    if (enviado && tab === 'caja') window.location.hash = rutaChat(chat)
  }

  return (
    <div className="pantalla obra">
      <header className="top top-obra">
        <a href="#inicio" className="atras" aria-label="Volver">‹</a>
        <div className="top-titulo">{obra.nombre}</div>
        <a href={`#obra-${obra.id}-caja`} className="top-saldo" title="Ver caja">
          <div className="kicker">Caja</div>
          <Saldo saldos={saldos(vivos, obra.id)} mostrarArs={vivos.some((m) => m.moneda === 'ARS' && m.confirmado)} />
        </a>
      </header>
      <nav className="tabs">
        <a href={rutaChat(chat)} className={tab === 'chat' ? 'activo' : ''}>
          Chats {porAplicar > 0 && <span className="badge pendiente">{porAplicar} por aplicar</span>}
        </a>
        <a href={`#obra-${obra.id}-caja`} className={tab === 'caja' ? 'activo' : ''}>
          Caja {pendientes > 0 && <span className="badge">{pendientes} sin Lebané</span>}
        </a>
      </nav>

      {tab === 'chat' && (
        <div className="chips-chats">
          {chats.map((c) => {
            const n = porAplicarEn(c)
            return (
              <a key={c.id} href={rutaChat(c)} className={'chip-chat' + (c.id === chat?.id ? ' on' : '')}
                title={c.tipo === 'privado' ? 'Privado: ' + miembrosDeChat(s, c).map((id) => perfiles[id]?.nombre).join(', ') : 'Todos los de la obra'}>
                {c.tipo === 'privado' ? '🔒 ' : '👥 '}{nombreChat(s, c)}
                {n > 0 && <span className="punto" />}
              </a>
            )
          })}
          <button className="chip-chat nuevo" onClick={() => setNuevoChat(true)}>+ Chat privado</button>
        </div>
      )}

      {tab === 'caja'
        ? <Caja obra={obra} movs={movs} onNuevo={() => setHoja({})} onAjuste={() => setAjuste(true)} />
        : chat && (
          <Chat
            key={chat.id}
            obra={obra}
            chat={chat}
            movs={movs.filter((m) => (m.mensaje_id ? msgIds.has(m.mensaje_id) : chat.tipo === 'general'))}
            onMarcar={(mensaje) => setHoja({ mensaje })}
            onNuevo={() => setHoja({})}
          />
        )}

      {hoja && <MovimientoSheet obra={obra} chat={chat} mensaje={hoja.mensaje} onClose={cerrarHoja} />}
      {ajuste && general && <AjusteSheet obra={obra} chat={general} onClose={() => setAjuste(false)} />}
      {nuevoChat && (
        <NuevoChat obra={obra} onClose={(c) => { setNuevoChat(false); if (c) window.location.hash = rutaChat(c) }} />
      )}
    </div>
  )
}
