import { api, modo, useStore } from '../lib/store'
import { saldos, hora, dia } from '../lib/format'
import Saldo from './Saldo'
import logo from '../assets/logo.png'

export default function Inicio() {
  const s = useStore()
  const { obras, mensajes, movimientos, perfiles, user, chats } = s
  const chatPriv = (m) => {
    const c = chats.find((x) => x.id === m.chat_id)
    return c && c.tipo === 'privado' ? '🔒 ' : ''
  }
  const total = saldos(movimientos)
  const hayArs = movimientos.some((m) => m.moneda === 'ARS' && !m.anulado && m.confirmado)
  const pendientesAprobar = Object.values(perfiles).filter((p) => p.estado === 'pendiente').length

  return (
    <div className="pantalla">
      <header className="top">
        <img src={logo} alt="" className="top-logo" />
        <div className="top-titulo">Caja escribanía</div>
        {user.rol === 'admin' && (
          <a href="#equipo" className="btn-equipo">
            Equipo{pendientesAprobar > 0 && <span className="badge pendiente">{pendientesAprobar}</span>}
          </a>
        )}
        <button className="link" onClick={() => api.logout()}>{user.nombre} · Salir</button>
      </header>

      <section className="total-general">
        <div className="kicker">Total en escribanía (todas las obras)</div>
        <Saldo saldos={total} mostrarArs={hayArs} grande />
      </section>

      <ul className="lista-obras">
        {obras.map((o) => {
          const ms = mensajes.filter((m) => m.obra_id === o.id)
          const ultimo = ms[ms.length - 1]
          const movs = movimientos.filter((m) => m.obra_id === o.id && !m.anulado)
          const pendientes = movs.filter((m) => m.confirmado && !m.en_lebane).length
          const porAplicar = movs.filter((m) => !m.confirmado).length
          return (
            <li key={o.id}>
              <a href={`#obra-${o.id}`} className="fila-obra">
                <div className="avatar-obra">{o.nombre.slice(0, 2).toUpperCase()}</div>
                <div className="fila-centro">
                  <div className="fila-nombre">{o.nombre}</div>
                  <div className="fila-preview">
                    {ultimo ? `${chatPriv(ultimo)}${perfiles[ultimo.autor_id]?.nombre ?? '?'}: ${ultimo.texto}` : 'Sin mensajes todavía'}
                  </div>
                </div>
                <div className="fila-derecha">
                  <Saldo saldos={saldos(movs, o.id)} mostrarArs={movs.some((m) => m.moneda === 'ARS' && m.confirmado)} />
                  <div className="fila-meta">
                    {porAplicar > 0 && <span className="badge pendiente">{porAplicar} por aplicar</span>}
                    {pendientes > 0 && <span className="badge" title="Movimientos sin pasar a Lebané">{pendientes} sin Lebané</span>}
                    {ultimo && <span className="hora">{dia(ultimo.created_at) === 'Hoy' ? hora(ultimo.created_at) : dia(ultimo.created_at)}</span>}
                  </div>
                </div>
              </a>
            </li>
          )
        })}
      </ul>

      {modo === 'demo' && (
        <button className="link centrado" onClick={() => api.reiniciarDemo()}>Borrar datos de prueba y empezar de nuevo</button>
      )}
    </div>
  )
}
