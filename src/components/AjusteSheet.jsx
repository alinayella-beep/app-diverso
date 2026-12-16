import { useState } from 'react'
import { api, useStore } from '../lib/store'
import { parseNumero } from '../lib/parse'
import { plata, saldos } from '../lib/format'

// Cargar a mano cuánta plata hay en la caja (saldo inicial o después de contarla)
export default function AjusteSheet({ obra, chat, onClose }) {
  const { movimientos } = useStore()
  const [moneda, setMoneda] = useState('USD')
  const [montoTxt, setMontoTxt] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const actual = saldos(movimientos, obra.id)[moneda]
  const real = montoTxt.trim() === '' ? null : parseNumero(montoTxt.replace(/[^\d.,-]/g, ''))
  const dif = real == null ? null : Math.round((real - actual) * 100) / 100
  const esInicial = !movimientos.some((m) => m.obra_id === obra.id && m.moneda === moneda && m.confirmado && !m.anulado)

  async function guardar() {
    if (dif == null || dif === 0) return
    setGuardando(true); setError('')
    const texto = esInicial
      ? `Saldo inicial de la caja: ${plata(real, moneda)}`
      : `Ajuste de caja: había ${plata(actual, moneda)} en la app y se contaron ${plata(real, moneda)} (${dif > 0 ? '+' : '−'}${plata(Math.abs(dif), moneda)})`
    try {
      await api.ajustarCaja(chat, texto, {
        tipo: dif > 0 ? 'ingreso' : 'egreso',
        monto: Math.abs(dif),
        moneda,
        detalle: esInicial ? 'Saldo inicial' : 'Ajuste de caja (conteo)',
      })
      onClose(true)
    } catch (e) {
      setError('No se pudo guardar: ' + (e.message || 'error'))
      setGuardando(false)
    }
  }

  return (
    <div className="fondo-hoja" onClick={() => onClose()}>
      <div className="hoja" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Cargar plata en caja">
        <div className="hoja-titulo">¿Cuánta plata hay en la caja? · {obra.nombre}</div>
        <div className="ayuda">Poné el total que hay hoy, contado. La app guarda la diferencia y avisa en el chat General.</div>
        <div className="fila-monto">
          <div className="toggle chico">
            <button className={moneda === 'USD' ? 'on' : ''} onClick={() => setMoneda('USD')}>USD</button>
            <button className={moneda === 'ARS' ? 'on' : ''} onClick={() => setMoneda('ARS')}>ARS</button>
          </div>
          <input className="input-monto" inputMode="decimal" placeholder="Total real" value={montoTxt} onChange={(e) => setMontoTxt(e.target.value)} autoFocus />
        </div>
        <div className="preview">
          En la app hoy: <b>{plata(actual, moneda)}</b>
          {dif != null && dif !== 0 && (
            <div>Queda en <b>{plata(real, moneda)}</b> ({dif > 0 ? 'suma' : 'resta'} {plata(Math.abs(dif), moneda)})</div>
          )}
          {dif === 0 && <div className="ayuda">Ya coincide, no hay nada que ajustar.</div>}
        </div>
        {error && <div className="error">{error}</div>}
        <div className="hoja-botones">
          <button className="btn secundario" onClick={() => onClose()}>Cancelar</button>
          <button className="btn" disabled={dif == null || dif === 0 || guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  )
}
