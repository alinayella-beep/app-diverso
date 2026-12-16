import { useState } from 'react'
import { api, useStore } from '../lib/store'
import { parseNumero } from '../lib/parse'
import { plata, saldos } from '../lib/format'

function Selector({ obras, valor, setValor, otro }) {
  return (
    <div className="obras-check">
      {obras.map((o) => (
        <button key={o.id} type="button" disabled={o.id === otro} className={'pill' + (valor === o.id ? ' on' : '')} onClick={() => setValor(o.id)}>{o.nombre}</button>
      ))}
    </div>
  )
}

// Préstamo o devolución entre obras: sale plata de una caja y entra en la otra
export default function TransferenciaSheet({ chat, inicial = {}, onClose }) {
  const { obras, movimientos } = useStore()
  const [origen, setOrigen] = useState(inicial.origen ?? null)
  const [destino, setDestino] = useState(inicial.destino ?? null)
  const [montoTxt, setMontoTxt] = useState(inicial.monto ? String(inicial.monto).replace('.', ',') : '')
  const [moneda, setMoneda] = useState(inicial.moneda || 'USD')
  const [detalle, setDetalle] = useState(inicial.detalle || '')
  const [devolver, setDevolver] = useState(inicial.devolver ?? true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const monto = parseNumero(montoTxt.replace(/[^\d.,]/g, '')) || 0
  const valido = origen && destino && origen !== destino && monto > 0
  const n = (id) => obras.find((o) => o.id === id)?.nombre

  async function enviar() {
    if (!valido) return
    setGuardando(true); setError('')
    const det = detalle.trim()
    const texto = `${inicial.esDevolucion ? 'Devolución' : 'Préstamo'}: ${n(origen)} → ${n(destino)} ${plata(monto, moneda)}${det ? ' · ' + det : ''}${devolver && !inicial.esDevolucion ? ' (hay que devolverlo)' : ''}`
    try {
      await api.enviarTransferencia(chat, texto, { origen, destino, monto, moneda, detalle: det || null, devolver })
      onClose(true)
    } catch (e) { setError('No se pudo enviar: ' + (e.message || 'error')); setGuardando(false) }
  }

  return (
    <div className="fondo-hoja" onClick={() => onClose()}>
      <div className="hoja" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Movimiento entre obras">
        <div className="hoja-titulo">{inicial.esDevolucion ? 'Devolver plata entre obras' : 'Mover plata entre obras'}</div>
        <div><div className="kicker">Sale de la caja de</div><Selector obras={obras} valor={origen} setValor={setOrigen} otro={destino} /></div>
        <div><div className="kicker">Entra en la caja de</div><Selector obras={obras} valor={destino} setValor={setDestino} otro={origen} /></div>
        <div className="fila-monto">
          <div className="toggle chico">
            <button className={moneda === 'USD' ? 'on' : ''} onClick={() => setMoneda('USD')}>USD</button>
            <button className={moneda === 'ARS' ? 'on' : ''} onClick={() => setMoneda('ARS')}>ARS</button>
          </div>
          <input className="input-monto" inputMode="decimal" placeholder="Monto" value={montoTxt} onChange={(e) => setMontoTxt(e.target.value)} />
        </div>
        <input placeholder="Para qué (opcional) ej: pago plomero Mendoza" value={detalle} onChange={(e) => setDetalle(e.target.value)} />
        {!inicial.esDevolucion && (
          <label className="check">
            <input type="checkbox" checked={devolver} onChange={(e) => setDevolver(e.target.checked)} />
            Hay que devolverla (queda anotado lo que se deben)
          </label>
        )}
        {valido && (
          <div className="preview">
            Cuando se aplique: {n(origen)} queda en <b>{plata(saldos(movimientos, origen)[moneda] - monto, moneda)}</b> y {n(destino)} en <b>{plata(saldos(movimientos, destino)[moneda] + monto, moneda)}</b>
          </div>
        )}
        {error && <div className="error">{error}</div>}
        <div className="hoja-botones">
          <button className="btn secundario" onClick={() => onClose()}>Cancelar</button>
          <button className="btn" disabled={!valido || guardando} onClick={enviar}>{guardando ? 'Enviando…' : 'Enviar al chat'}</button>
        </div>
      </div>
    </div>
  )
}
