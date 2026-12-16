import { useState } from 'react'
import { api, useStore } from '../lib/store'

export default function NuevoChat({ obra, onClose }) {
  const { obraMiembros, perfiles, user } = useStore()
  const [sel, setSel] = useState(new Set())
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState('')
  const [creando, setCreando] = useState(false)
  const gente = obraMiembros
    .filter((m) => m.obra_id === obra.id && m.perfil_id !== user.id && perfiles[m.perfil_id]?.estado === 'activo')
    .map((m) => perfiles[m.perfil_id])
  const toggle = (id) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); setSel(n) }

  async function crear() {
    setCreando(true); setError('')
    try { onClose(await api.crearChat(obra.id, nombre.trim(), [...sel])) } catch (e) { setError(e.message || 'No se pudo crear'); setCreando(false) }
  }

  return (
    <div className="fondo-hoja" onClick={() => onClose()}>
      <div className="hoja" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Nuevo chat privado">
        <div className="hoja-titulo">Chat privado · {obra.nombre}</div>
        <div className="ayuda">Solo lo van a ver las personas que elijas. Los movimientos que se apliquen ahí igual suman a la caja de la obra.</div>
        <div className="obras-check">
          {gente.length === 0 && <div className="ayuda">No hay otras personas en esta obra todavía.</div>}
          {gente.map((p) => (
            <label key={p.id} className={'pill' + (sel.has(p.id) ? ' on' : '')}>
              <input type="checkbox" checked={sel.has(p.id)} onChange={() => toggle(p.id)} />
              {p.nombre}
            </label>
          ))}
        </div>
        <input placeholder="Nombre del chat (opcional) ej: Pagos proveedores" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        {error && <div className="error">{error}</div>}
        <div className="hoja-botones">
          <button className="btn secundario" onClick={() => onClose()}>Cancelar</button>
          <button className="btn" disabled={sel.size === 0 || creando} onClick={crear}>{creando ? 'Creando…' : 'Crear chat'}</button>
        </div>
      </div>
    </div>
  )
}
