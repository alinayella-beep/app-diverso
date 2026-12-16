import { useLayoutEffect, useRef, useState } from 'react'
import { api, useStore } from '../lib/store'
import { dia, hora, plata, saldos } from '../lib/format'

function ChipMovimiento({ m }) {
  const estado = m.anulado ? ' · anulado' : m.confirmado ? ' · en caja' : ' · por aplicar'
  return (
    <div className={`chip ${m.tipo}${m.anulado ? ' anulado' : ''}${!m.confirmado && !m.anulado ? ' por-aplicar' : ''}`}>
      {m.ajuste ? (m.tipo === 'ingreso' ? '▲ Ajuste +' : '▼ Ajuste −') : m.tipo === 'ingreso' ? '▲ Entró' : '▼ Salió'} {plata(m.monto, m.moneda)}
      {estado}
      {!m.anulado && m.en_lebane && ' · ✓ Lebané'}
    </div>
  )
}

// Botón grande dentro del mensaje para aplicar un movimiento pendiente a la caja
function Aplicar({ m, movimientos, perfiles }) {
  const [cancelando, setCancelando] = useState(false)
  const [error, setError] = useState('')
  const actual = saldos(movimientos, m.obra_id)[m.moneda]
  const despues = actual + (m.tipo === 'ingreso' ? Number(m.monto) : -Number(m.monto))
  const hacer = async (patch) => {
    setError('')
    try { await api.actualizarMovimiento(m.id, patch) } catch (e) { setError(e.message || 'No se pudo') }
  }
  if (m.anulado) return <div className="estado-mov">Anulado por {perfiles[m.anulado_por]?.nombre ?? '?'}</div>
  if (m.confirmado) return <div className="estado-mov ok">✓ Aplicado a la caja por {perfiles[m.confirmado_por]?.nombre ?? '?'}</div>
  return (
    <div className="aplicar" onClick={(e) => e.stopPropagation()}>
      <button className="btn btn-aplicar" onClick={() => hacer({ confirmado: true })}>
        Aplicar a la caja
        <small>Queda en {plata(despues, m.moneda)}</small>
      </button>
      {cancelando ? (
        <span className="confirmar">¿Cancelar este movimiento?
          <button className="link peligro" onClick={() => hacer({ anulado: true })}>Sí</button>
          <button className="link" onClick={() => setCancelando(false)}>No</button>
        </span>
      ) : (
        <button className="link" onClick={() => setCancelando(true)}>Cancelar movimiento</button>
      )}
      {error && <div className="error">{error}</div>}
    </div>
  )
}

export default function Chat({ chat, movs, onMarcar, onNuevo }) {
  const { mensajes, perfiles, user, movimientos } = useStore()
  const [texto, setTexto] = useState('')
  const [abierto, setAbierto] = useState(null) // id del mensaje con menú abierto
  const [error, setError] = useState('')
  const fin = useRef(null)
  const ms = mensajes.filter((m) => m.chat_id === chat.id)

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
    try { await api.enviarMensaje(chat, t) } catch { setError('No se pudo mandar. Revisá la conexión.'); setTexto(t) }
  }

  let diaAnterior = null
  return (
    <>
      <div className="chat">
        {items.length === 0 && <div className="vacio">Todavía no hay mensajes acá.{chat.tipo === 'privado' && ' Este chat es privado: solo lo ven las personas que están en él.'}</div>}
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
          const pendiente = asociados.find((v) => !v.confirmado && !v.anulado)
          const principal = pendiente || asociados.find((v) => !v.anulado) || asociados[asociados.length - 1]
          return [sep, (
            <div key={it.k} className={'burbuja-fila' + (mio ? ' mio' : '')}>
              <div
                role="button"
                tabIndex={0}
                className={'burbuja' + (activo ? ' con-mov' : '') + (pendiente ? ' pendiente' : '')}
                onClick={() => setAbierto(abierto === m.id ? null : m.id)}
              >
                {!mio && <div className="autor">{perfiles[m.autor_id]?.nombre ?? '?'}</div>}
                <div className="texto">{m.texto}</div>
                {asociados.map((v) => <ChipMovimiento key={v.id} m={v} />)}
                {principal && <Aplicar m={principal} movimientos={movimientos} perfiles={perfiles} />}
                <div className="hora">{hora(m.created_at)}</div>
              </div>
              {abierto === m.id && !activo && (
                <div className="menu-mensaje">
                  <button className="btn" onClick={() => { setAbierto(null); onMarcar(m) }}>💵 Aplicar a la caja</button>
                </div>
              )}
            </div>
          )]
        })}
        <div ref={fin} />
      </div>
      {error && <div className="error barra-error">{error}</div>}
      <form className="composer" onSubmit={enviar}>
        <button type="button" className="btn plata" onClick={onNuevo} aria-label="Mandar movimiento de caja" title="Mandar movimiento de caja">$</button>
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
