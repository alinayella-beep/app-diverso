import { useState } from 'react'
import { api, useStore } from '../lib/store'
import { sugerirMovimiento, parseNumero } from '../lib/parse'
import { plata, saldos } from '../lib/format'

export default function MovimientoSheet({ obra, mensaje, onClose }) {
  const { movimientos, perfiles } = useStore()
  const sug = sugerirMovimiento(mensaje?.texto) || {}
  const [tipo, setTipo] = useState(sug.tipo || null)
  const [montoTxt, setMontoTxt] = useState(sug.monto ? String(sug.monto).replace('.', ',') : '')
  const [moneda, setMoneda] = useState(sug.moneda || 'USD')
  const [detalle, setDetalle] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const monto = parseNumero(montoTxt.replace(/[^\d.,]/g, '')) || 0
  const actual = saldos(movimientos, obra.id)[moneda]
  const despues = tipo ? actual + (tipo === 'ingreso' ? monto : -monto) : null
  const valido = tipo && monto > 0

  async function guardar() {
    if (!valido) return
    setGuardando(true); setError('')
    try {
      await api.crearMovimiento({
        obra_id: obra.id,
        mensaje_id: mensaje?.id ?? null,
        tipo,
        monto,
        moneda,
        detalle: detalle.trim() || null,
      })
      onClose()
    } catch (e) {
      setError('No se pudo guardar: ' + (e.message || 'error'))
      setGuardando(false)
    }
  }

  return (
    <div className="fondo-hoja" onClick={onClose}>
      <div className="hoja" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Movimiento de caja">
        <div className="hoja-titulo">Movimiento de caja · {obra.nombre}</div>
        {mensaje && (
          <blockquote className="cita">
            <b>{perfiles[mensaje.autor_id]?.nombre}:</b> {mensaje.texto}
          </blockquote>
        )}

        <div className="toggle">
          <button className={tipo === 'ingreso' ? 'on ingreso' : ''} onClick={() => setTipo('ingreso')}>▲ Entró plata</button>
          <button className={tipo === 'egreso' ? 'on egreso' : ''} onClick={() => setTipo('egreso')}>▼ Salió plata</button>
        </div>

        <div className="fila-monto">
          <div className="toggle chico">
            <button className={moneda === 'USD' ? 'on' : ''} onClick={() => setMoneda('USD')}>USD</button>
            <button className={moneda === 'ARS' ? 'on' : ''} onClick={() => setMoneda('ARS')}>ARS</button>
          </div>
          <input
            className="input-monto"
            inputMode="decimal"
            placeholder="Monto"
            value={montoTxt}
            onChange={(e) => setMontoTxt(e.target.value)}
            autoFocus={!sug.monto}
          />
        </div>

        <input placeholder="Detalle (opcional) ej: cuota Gómez 3B" value={detalle} onChange={(e) => setDetalle(e.target.value)} />

        {valido && (
          <div className="preview">
            Caja {moneda}: {plata(actual, moneda)} → <b className={despues < 0 ? 'negativo' : ''}>{plata(despues, moneda)}</b>
            {despues < 0 && <div className="aviso">Ojo: la caja quedaría en negativo.</div>}
          </div>
        )}
        {!tipo && <div className="ayuda">Elegí si entró o salió plata.</div>}
        {error && <div className="error">{error}</div>}

        <div className="hoja-botones">
          <button className="btn secundario" onClick={onClose}>Cancelar</button>
          <button className="btn" disabled={!valido || guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Confirmar'}</button>
        </div>
      </div>
    </div>
  )
}
