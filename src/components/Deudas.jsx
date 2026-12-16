import { useStore, deudasEntreObras } from '../lib/store'
import { plata } from '../lib/format'

// Lista de lo que se deben las obras entre sí. Si se pasa obraId, solo las de esa obra.
export default function Deudas({ obraId, onDevolver }) {
  const { movimientos, obras } = useStore()
  const n = (id) => obras.find((o) => o.id === id)?.nombre ?? '?'
  const lista = deudasEntreObras(movimientos).filter((d) => obraId == null || d.debe === obraId || d.a === obraId)
  if (lista.length === 0) return obraId == null ? <div className="deudas vacia">Ninguna obra le debe plata a otra 👌</div> : null
  return (
    <ul className="deudas">
      {lista.map((d) => (
        <li key={`${d.debe}-${d.a}-${d.moneda}`}>
          <span><b>{n(d.debe)}</b> le debe a <b>{n(d.a)}</b></span>
          <span className="deuda-monto">{plata(d.monto, d.moneda)}</span>
          {onDevolver && <button className="btn chico" onClick={() => onDevolver(d)}>Devolver</button>}
        </li>
      ))}
    </ul>
  )
}
