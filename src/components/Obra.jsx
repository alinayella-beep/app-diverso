import { useState } from 'react'
import { useStore } from '../lib/store'
import { saldos } from '../lib/format'
import Saldo from './Saldo'
import Chat from './Chat'
import Caja from './Caja'
import MovimientoSheet from './MovimientoSheet'

export default function Obra({ obra, tab }) {
  const { movimientos } = useStore()
  const [hoja, setHoja] = useState(null) // { mensaje? } cuando se está cargando un movimiento
  const movs = movimientos.filter((m) => m.obra_id === obra.id)
  const vivos = movs.filter((m) => !m.anulado)
  const pendientes = vivos.filter((m) => m.confirmado && !m.en_lebane).length
  const porAplicar = vivos.filter((m) => !m.confirmado).length
  const cerrarHoja = (enviado) => {
    setHoja(null)
    if (enviado) window.location.hash = `#obra-${obra.id}`
  }

  return (
    <div className="pantalla obra">
      <header className="top top-obra">
        <a href="#inicio" className="atras" aria-label="Volver">‹</a>
        <div className="top-titulo">{obra.nombre}</div>
        <a href={`#obra-${obra.id}-caja`} className="top-saldo" title="Ver caja">
          <div className="kicker">Caja</div>
          <Saldo saldos={saldos(vivos, obra.id)} mostrarArs={vivos.some((m) => m.moneda === 'ARS')} />
        </a>
      </header>
      <nav className="tabs">
        <a href={`#obra-${obra.id}`} className={tab === 'chat' ? 'activo' : ''}>
          Chat {porAplicar > 0 && <span className="badge pendiente">{porAplicar} por aplicar</span>}
        </a>
        <a href={`#obra-${obra.id}-caja`} className={tab === 'caja' ? 'activo' : ''}>
          Caja {pendientes > 0 && <span className="badge">{pendientes} sin Lebané</span>}
        </a>
      </nav>

      {tab === 'caja'
        ? <Caja obra={obra} movs={movs} onNuevo={() => setHoja({})} />
        : <Chat obra={obra} movs={movs} onMarcar={(mensaje) => setHoja({ mensaje })} onNuevo={() => setHoja({})} />}

      {hoja && <MovimientoSheet obra={obra} mensaje={hoja.mensaje} onClose={cerrarHoja} />}
    </div>
  )
}
