import { plata } from '../lib/format'

// Muestra el saldo: USD grande, ARS chico (solo si hay movimientos en pesos)
export default function Saldo({ saldos, mostrarArs, grande }) {
  return (
    <div className={'saldo' + (grande ? ' saldo-grande' : '')}>
      <div className={'saldo-usd' + (saldos.USD < 0 ? ' negativo' : '')}>{plata(saldos.USD, 'USD')}</div>
      {mostrarArs && <div className={'saldo-ars' + (saldos.ARS < 0 ? ' negativo' : '')}>{plata(saldos.ARS, 'ARS')}</div>}
    </div>
  )
}
