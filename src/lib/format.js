const fmt = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })

export function plata(monto, moneda) {
  const pre = moneda === 'USD' ? 'US$ ' : '$ '
  return pre + fmt.format(monto)
}

export function hora(iso) {
  return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}

export function dia(iso) {
  const d = new Date(iso)
  const hoy = new Date()
  const ayer = new Date(); ayer.setDate(hoy.getDate() - 1)
  if (d.toDateString() === hoy.toDateString()) return 'Hoy'
  if (d.toDateString() === ayer.toDateString()) return 'Ayer'
  return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
}

export function fechaCorta(iso) {
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) + ' ' + hora(iso)
}

// Suma la caja de una obra (solo movimientos no anulados)
export function saldos(movimientos, obraId) {
  const out = { USD: 0, ARS: 0 }
  for (const m of movimientos) {
    if (m.anulado || !m.confirmado || (obraId != null && m.obra_id !== obraId)) continue
    out[m.moneda] += m.tipo === 'ingreso' ? Number(m.monto) : -Number(m.monto)
  }
  return out
}
