import { useState } from 'react'
import { api, useStore } from '../lib/store'

function Persona({ p, obras, obrasDe, esYo }) {
  const [sel, setSel] = useState(() => new Set(obrasDe))
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const cambio = sel.size !== obrasDe.length || obrasDe.some((o) => !sel.has(o))
  const toggle = (id) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); setSel(n); setOk('') }
  const cambiarRol = async (rol) => {
    setError(''); setOk('')
    try { await api.guardarPersona(p.id, { rol }); setOk('Guardado ✓') } catch (e) { setError(e.message || 'No se pudo guardar') }
  }
  const guardar = async (estado) => {
    setError(''); setOk('')
    try {
      await api.guardarPersona(p.id, { estado, obras: estado === 'bloqueado' ? [] : [...sel] })
      setOk(estado === 'activo' && p.estado !== 'activo' ? 'Aprobado ✓' : 'Guardado ✓')
    } catch (e) { setError(e.message || 'No se pudo guardar') }
  }

  return (
    <li className={'persona ' + p.estado}>
      <div className="persona-cabeza">
        <div>
          <b>{p.nombre}</b>{p.rol === 'admin' && <span className="badge">admin</span>}
          <div className="mov-meta">{p.email}</div>
        </div>
        {p.estado === 'bloqueado' && <span className="mov-meta">Sin acceso</span>}
      </div>
      {p.estado === 'activo' && !esYo && (
        <label className="check admin-check">
          <input type="checkbox" checked={p.rol === 'admin'} onChange={(e) => cambiarRol(e.target.checked ? 'admin' : 'miembro')} />
          Puede aprobar gente nueva (ve el botón Equipo y todas las obras)
        </label>
      )}
      {p.rol === 'admin' && (ok || error) && <div className="persona-acciones">{ok && <span className="aviso-ok">{ok}</span>}{error && <span className="error">{error}</span>}</div>}
      {p.rol !== 'admin' && (
        <>
          <div className="obras-check">
            {obras.map((o) => (
              <label key={o.id} className={'pill' + (sel.has(o.id) ? ' on' : '')}>
                <input type="checkbox" checked={sel.has(o.id)} onChange={() => toggle(o.id)} />
                {o.nombre}
              </label>
            ))}
          </div>
          <div className="persona-acciones">
            {p.estado === 'pendiente' && (
              <>
                <button className="btn" disabled={sel.size === 0} onClick={() => guardar('activo')}>Aprobar</button>
                <button className="link peligro" onClick={() => guardar('bloqueado')}>Rechazar</button>
              </>
            )}
            {p.estado === 'activo' && (
              <>
                <button className="btn" disabled={!cambio} onClick={() => guardar()}>Guardar obras</button>
                {!esYo && <button className="link peligro" onClick={() => guardar('bloqueado')}>Quitar acceso</button>}
              </>
            )}
            {p.estado === 'bloqueado' && <button className="btn secundario" onClick={() => guardar('activo')}>Devolver acceso</button>}
            {p.estado === 'pendiente' && sel.size === 0 && <span className="ayuda">Elegí al menos una obra</span>}
            {ok && <span className="aviso-ok">{ok}</span>}
          </div>
          {error && <div className="error">{error}</div>}
        </>
      )}
    </li>
  )
}

export default function Equipo() {
  const { perfiles, obras, obraMiembros, user } = useStore()
  const [copiado, setCopiado] = useState(false)
  const link = window.location.origin + window.location.pathname
  const textoInvitacion = `Te invito a la app de caja de DIVERSO. Entrá acá, tocá "Crear cuenta" y avisame: ${link}`
  const todos = Object.values(perfiles)
  const pendientes = todos.filter((p) => p.estado === 'pendiente')
  const activos = todos.filter((p) => p.estado === 'activo')
  const bloqueados = todos.filter((p) => p.estado === 'bloqueado')
  const obrasDe = (id) => obraMiembros.filter((m) => m.perfil_id === id).map((m) => m.obra_id)

  async function copiar() {
    try { await navigator.clipboard.writeText(textoInvitacion); setCopiado(true) } catch { setCopiado(false) }
  }

  return (
    <div className="pantalla">
      <header className="top">
        <a href="#inicio" className="atras" aria-label="Volver">‹</a>
        <div className="top-titulo">Equipo</div>
      </header>
      <div className="caja">
        <section className="tarjeta invitar">
          <div className="kicker">Invitar a alguien</div>
          <p>Mandale este mensaje. La persona crea su cuenta y te aparece acá abajo para que la apruebes y elijas a qué obras entra.</p>
          <div className="cita">{textoInvitacion}</div>
          <div className="persona-acciones">
            <a className="btn whatsapp" href={`https://wa.me/?text=${encodeURIComponent(textoInvitacion)}`} target="_blank" rel="noreferrer">Mandar por WhatsApp</a>
            <button className="btn secundario" onClick={copiar}>{copiado ? 'Copiado ✓' : 'Copiar'}</button>
          </div>
        </section>

        {pendientes.length > 0 && <h3 className="subtitulo">Esperando tu aprobación</h3>}
        <ul className="personas">
          {pendientes.map((p) => <Persona key={p.id} p={p} obras={obras} obrasDe={obrasDe(p.id)} />)}
        </ul>

        <h3 className="subtitulo">Integrantes y sus obras</h3>
        <ul className="personas">
          {activos.map((p) => <Persona key={p.id} p={p} obras={obras} obrasDe={obrasDe(p.id)} esYo={p.id === user.id} />)}
        </ul>

        {bloqueados.length > 0 && <h3 className="subtitulo">Sin acceso</h3>}
        <ul className="personas">
          {bloqueados.map((p) => <Persona key={p.id} p={p} obras={obras} obrasDe={obrasDe(p.id)} />)}
        </ul>
      </div>
    </div>
  )
}
