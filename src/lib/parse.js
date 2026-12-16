// Lee un mensaje de chat y adivina si habla de un movimiento de caja.
// Ej: "entraron US$2.000" -> { tipo: 'ingreso', monto: 2000, moneda: 'USD' }
// Es solo una sugerencia: la persona siempre confirma antes de guardar.

const INGRESO = /\b(entr(o|ó|aron|a|an|ó)|ingres\w*|recib\w*|cobr\w*|deposit\w*|trajo|trajeron|lleg(o|ó|aron)|dej(o|ó|aron)|sum(o|ó|ar|amos))\b/i
const EGRESO = /\b(sal(io|ió|ieron|e|en)|pag\w*|retir\w*|sac(o|ó|aron|amos|ar)|saqu\w*|entreg\w*|gast\w*|us(o|ó|aron|amos)|devolv\w*|devuelv\w*|llev(o|ó|aron|amos))\b/i
const USD = /(u\$s|us\$|u\$d|usd|d[oó]lar|dolares|verdes|billetes? verdes)/i
const ARS = /(\bars\b|\bpesos?\b|\$\s?ar)/i

// Convierte "2.000", "1.500,50", "2000", "2,5" (en contexto de "mil") a número
export function parseNumero(raw) {
  let s = raw.trim()
  const hasDot = s.includes('.')
  const hasComma = s.includes(',')
  if (hasDot && hasComma) {
    // El último separador es el decimal
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
  } else if (hasDot) {
    const parts = s.split('.')
    // 2.000 / 12.500.000 -> miles; 2.5 -> decimal
    if (parts.slice(1).every((p) => p.length === 3)) s = parts.join('')
  } else if (hasComma) {
    const parts = s.split(',')
    if (parts.slice(1).every((p) => p.length === 3)) s = parts.join('')
    else s = s.replace(',', '.')
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

export function sugerirMovimiento(texto) {
  if (!texto) return null
  const t = texto.toLowerCase()
  const re = /(\d[\d.,]*)\s*(mil|k|lucas?|palos?|millones?|m\b)?/gi
  let mejor = null
  for (const m of t.matchAll(re)) {
    let n = parseNumero(m[1].replace(/[.,]$/, ''))
    if (n == null || n === 0) continue
    const mult = (m[2] || '').toLowerCase()
    if (mult === 'mil' || mult === 'k' || mult.startsWith('luca')) n *= 1000
    else if (mult.startsWith('palo') || mult.startsWith('millon') || mult === 'm') n *= 1_000_000
    if (!mejor || n > mejor) mejor = n
  }
  if (mejor == null) return null

  const esEgreso = EGRESO.test(t)
  const esIngreso = INGRESO.test(t)
  let tipo = null
  if (esIngreso && !esEgreso) tipo = 'ingreso'
  else if (esEgreso && !esIngreso) tipo = 'egreso'
  else if (esIngreso && esEgreso) tipo = t.search(INGRESO) < t.search(EGRESO) ? 'ingreso' : 'egreso'

  // Por defecto USD: es la moneda principal de la caja
  const moneda = ARS.test(t) && !USD.test(t) ? 'ARS' : 'USD'
  return { tipo, monto: Math.round(mejor * 100) / 100, moneda }
}
