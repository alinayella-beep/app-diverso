import { useState } from 'react'
import { api, useStore } from '../lib/store'
import { fechaCorta, plata, saldos } from '../lib/format'
import Deudas from './Deudas'

export default function Caja({ obra, movs, onNuevo, onAjuste }) {
  const { perfiles, mensajes, obras } = useStore()
  const [filtro, setFiltro] = useState('todos')
  const [anulando, setAnulando] = useState(null)
  const [error, setError] = useState('')
  const vivos = movs.filter((m) => !m.anulado)
  const s = saldos(vivos, obra.id)
  const hayArs = vivos.some((m) => m.moneda === 'ARS' && m.confirmado)

  // Saldo corrido (cómo quedó la caja después de cada movimiento)
  const corrido = {}
  const acum = { USD: 0, ARS: 0 }
  for (const m of movs) {
    if (!m.anulado && m.confirmado) acum[m.moneda] += m.tipo === 'ingreso' ? Number(m.monto) : -Number(m.monto)
    corrido[m.id] = acum[m.moneda]
  }

  const lista = movs
    .filter((m) => filtro === 'todos' || (!m.anulado && m.confirmado && !m.en_lebane))
    .slice()
    .reverse()

  async function aplicarGrupo(m) {
    setError('')
    try { await api.actualizarDeMensaje(m.mensaje_id, { confirmado: true }) } catch (e) { setError(e.message || 'No se pudo guardar') }
  }
  async function cambiar(id, patch) {
    setError('')
    try { await api.actualizarMovimiento(id, patch) } catch (e) { setError(e.message || 'No se pudo guardar') }
  }

  return (
    <div className="caja">
      <div className="tarjetas">
        <div className="tarjeta oscura">
          <div className="kicker">Dólares en caja</div>
          <div className={'cifra' + (s.USD < 0 ? ' negativo' : '')}>{plata(s.USD, 'USD')}</div>
        </div>
        {hayArs && (
          <div className="tarjeta">
            <div className="kicker">Pesos en caja</div>
            <div className={'cifra' + (s.ARS < 0 ? ' negativo' : '')}>{plata(s.ARS, 'ARS')}</div>
          </div>
        )}
      </div>

      <Deudas obraId={obra.id} />

      {!vivos.some((m) => m.confirmado) ? (
        <button className="tarjeta arrancar" onClick={onAjuste}>
          <b>Esta caja arranca en cero.</b> Tocá acá para cargar cuánta plata hay hoy y empezar desde ese número.
        </button>
      ) : (
        <button className="link" onClick={onAjuste}>¿No coincide con lo que hay? Cargar el total real de la caja</button>
      )}

      <div className="caja-acciones">
        <div className="toggle chico">
          <button className={filtro === 'todos' ? 'on' : ''} onClick={() => setFiltro('todos')}>Todos</button>
          <button className={filtro === 'pendientes' ? 'on' : ''} onClick={() => setFiltro('pendientes')}>Sin pasar a Lebané</button>
        </div>
        <button className="btn" onClick={onNuevo}>+ Mandar movimiento</button>
      </div>
      {error && <div className="error">{error}</div>}

      {lista.length === 0 && <div className="vacio">{filtro === 'todos' ? 'Todavía no hay movimientos. Mandá uno desde el chat con el botón $.' : 'Todo pasado a Lebané 👌'}</div>}

      <ul className="movs">
        {lista.map((m) => {
          const msg = m.mensaje_id && mensajes.find((x) => x.id === m.mensaje_id)
          return (
            <li key={m.id} className={'mov ' + m.tipo + (m.anulado ? ' anulado' : '')}>
              <div className="mov-linea">
                <span className="mov-monto">{m.tipo === 'ingreso' ? '+' : '−'} {plata(m.monto, m.moneda)}
                  {m.contra_obra_id && <span className="badge transf">{m.tipo === 'egreso' ? '→ ' : '← '}{obras.find((o) => o.id === m.contra_obra_id)?.nombre}</span>}
                  {m.ajuste && <span className="badge ajuste">{m.detalle === 'Saldo inicial' ? 'saldo inicial' : 'ajuste'}</span>}
                </span>
                {!m.anulado && m.confirmado && <span className="mov-corrido">Caja: {plata(corrido[m.id], m.moneda)}</span>}
                {!m.anulado && !m.confirmado && <span className="badge pendiente">por aplicar</span>}
                {m.anulado && <span className="mov-corrido">ANULADO</span>}
              </div>
              <div className="mov-detalle">
                {m.detalle || (msg ? `"${msg.texto}"` : 'Sin detalle')}
              </div>
              <div className="mov-meta">
                {fechaCorta(m.created_at)} · cargó {perfiles[m.creado_por]?.nombre ?? '?'}
                {msg && m.detalle && <> · mensaje de {perfiles[msg.autor_id]?.nombre}</>}
                {m.confirmado && m.confirmado_por && <> · aplicó {perfiles[m.confirmado_por]?.nombre}</>}
                {m.anulado && m.anulado_por && <> · anuló {perfiles[m.anulado_por]?.nombre}</>}
              </div>
              {!m.anulado && !m.confirmado && (
                <div className="mov-acciones">
                  <button className="btn" onClick={() => (m.contra_obra_id ? aplicarGrupo(m) : cambiar(m.id, { confirmado: true }))}>
                    {m.contra_obra_id ? 'Aplicar en las dos cajas' : 'Aplicar a la caja'}
                  </button>
                  <a className="link" href={m.contra_obra_id ? '#entre-obras' : `#obra-${obra.id}`}>Ver en el chat</a>
                </div>
              )}
              {!m.anulado && m.confirmado && (
                <div className="mov-acciones">
                  <label className="check">
                    <input type="checkbox" checked={m.en_lebane} onChange={(e) => cambiar(m.id, { en_lebane: e.target.checked })} />
                    Ya cargado en Lebané
                  </label>
                  {anulando === m.id ? (
                    <span className="confirmar">
                      ¿Anular?
                      <button className="link peligro" onClick={() => { setAnulando(null); cambiar(m.id, { anulado: true }) }}>Sí, anular</button>
                      <button className="link" onClick={() => setAnulando(null)}>No</button>
                    </span>
                  ) : (
                    <button className="link" onClick={() => setAnulando(m.id)}>Anular</button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
