import { useLayoutEffect, useRef, useState } from 'react'
import { api, useStore } from '../lib/store'
import { dia, hora, plata } from '../lib/format'

function ChipMovimiento({ m }) {
  return (
    <div className={`chip ${m.tipo}${m.anulado ? ' anulado' : ''}`}>
      {m.tipo === 'ingreso' ? '▲ Entró' : '▼ Salió'} {plata(m.monto, m.moneda)}
      {m.anulado ? ' · anulado' : ' · en caja'}
      {!m.anulado && m.en_lebane && ' · ✓ Lebané'}
    </div>
  )
}

export default function Chat({ obra, movs, onMarcar }) {
  const { mensajes, perfiles, user } = useStore()
  const [texto, setTexto] = useState('')
  const [abierto, setAbierto] = useState(null) // id del mensaje con menú abierto
  const [error, setError] = useState('')
  const fin = useRef(null)
  const ms = mensajes.filter((m) => m.obra_id === obra.id)

  // Mezclamos mensajes y movimientos cargados sin mensaje, en orden de fecha
  const items = [
    ...ms.map((m) => ({ k: 'm' + m.id, fecha: m.created_at, mensaje: m })),
    ...movs.filter((m) => !m.mensaje_id).map((m) => ({ k: 'v' + m.id, fecha: m.created_at, mov: m })),
  ].sort((a, b) => (a.fecha < b.fecha ? -1 : 1))

  useLayoutEffect(() => { fin.current?.scrollIntoView() }, [items.length])

  async function enviar(e) {
    e.preventDefault()
    const t = texto.trim()
    if (!t) return
    setTexto(''); setError('')
    try { await api.enviarMensaje(obra.id, t) } catch { setError('No se pudo mandar. Revisá la conexión.'); setTexto(t) }
  }

  let diaAnterior = null
  return (
    <>
      <div className="chat">
        {items.length === 0 && <div className="vacio">Todavía no hay mensajes en {obra.nombre}.</div>}
        {items.map((it) => {
          const d = dia(it.fecha)
          const sep = d !== diaAnterior ? <div className="separador-dia" key={'d' + it.k}>{d}</div> : null
          diaAnterior = d
          if (it.mov) {
            const m = it.mov
            return [sep, (
              <div className="sistema" key={it.k}>
                {perfiles[m.creado_por]?.nombre} cargó un movimiento{m.detalle ? `: ${m.detalle}` : ''}
                <ChipMovimiento m={m} />
              </div>
            )]
          }
          const m = it.mensaje
          const mio = m.autor_id === user.id
          const asociados = movs.filter((v) => v.mensaje_id === m.id)
          const activo = asociados.some((v) => !v.anulado)
          return [sep, (
            <div key={it.k} className={'burbuja-fila' + (mio ? ' mio' : '')}>
              <button className={'burbuja' + (activo ? ' con-mov' : '')} onClick={() => setAbierto(abierto === m.id ? null : m.id)}>
                {!mio && <div className="autor">{perfiles[m.autor_id]?.nombre ?? '?'}</div>}
                <div className="texto">{m.texto}</div>
                {asociados.map((v) => <ChipMovimiento key={v.id} m={v} />)}
                <div className="hora">{hora(m.created_at)}</div>
              </button>
              {abierto === m.id && (
                <div className="menu-mensaje">
                  {activo ? (
                    <a href={`#/obra/${obra.id}/caja`}>Ver en la caja</a>
                  ) : (
                    <button className="btn" onClick={() => { setAbierto(null); onMarcar(m) }}>💵 Marcar como movimiento de caja</button>
                  )}
                </div>
              )}
            </div>
          )]
        })}
        <div ref={fin} />
      </div>
      {error && <div className="error barra-error">{error}</div>}
      <form className="composer" onSubmit={enviar}>
        <textarea
          rows={1}
          value={texto}
          placeholder="Escribí un mensaje"
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) enviar(e) }}
        />
        <button className="btn enviar" aria-label="Enviar">➤</button>
      </form>
    </>
  )
}
