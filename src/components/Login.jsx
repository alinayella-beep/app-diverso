import { useState } from 'react'
import { api, modo, useStore } from '../lib/store'
import logo from '../assets/logo.png'

export default function Login() {
  const { perfiles } = useStore()
  const [vista, setVista] = useState('entrar')
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [cargando, setCargando] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setError(''); setAviso(''); setCargando(true)
    try {
      if (vista === 'entrar') await api.login(email.trim(), pass)
      else {
        if (modo !== 'demo' && pass.length < 6) throw new Error('La contraseña tiene que tener al menos 6 caracteres')
        const r = await api.registrarse(nombre.trim(), email.trim(), pass)
        if (!r.sesion) { setAviso('Te mandamos un mail para confirmar la cuenta. Abrilo y después entrá acá.'); setVista('entrar') }
      }
    } catch (err) { setError(err.message) } finally { setCargando(false) }
  }

  return (
    <div className="login">
      <img src={logo} alt="DIVERSO Desarrollos" className="login-logo" />
      <h1>Caja escribanía</h1>
      <div className="toggle login-tabs">
        <button className={vista === 'entrar' ? 'on' : ''} onClick={() => setVista('entrar')}>Entrar</button>
        <button className={vista === 'crear' ? 'on' : ''} onClick={() => setVista('crear')}>Crear cuenta</button>
      </div>
      {modo === 'demo' && vista === 'entrar' ? (
        <div className="login-box">
          <p>Modo prueba. Elegí con quién querés entrar:</p>
          {Object.values(perfiles).map((p) => (
            <button key={p.id} className="btn btn-big" onClick={() => api.login(p.id)}>
              Entrar como {p.nombre}{p.estado === 'pendiente' ? ' (sin aprobar)' : ''}
            </button>
          ))}
        </div>
      ) : (
        <form className="login-box" onSubmit={enviar}>
          {vista === 'crear' && (
            <>
              <p>Creá tu cuenta. Después Ali la aprueba y te suma a las obras.</p>
              <input placeholder="Tu nombre (como te van a ver en el chat)" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
            </>
          )}
          <input type="email" placeholder="Mail" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          <input type="password" placeholder="Contraseña" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={vista === 'crear' ? 'new-password' : 'current-password'} required={modo !== 'demo'} />
          {aviso && <div className="aviso-ok">{aviso}</div>}
          {error && <div className="error">{error}</div>}
          <button className="btn btn-big" disabled={cargando}>{cargando ? 'Un momento…' : vista === 'crear' ? 'Crear cuenta' : 'Entrar'}</button>
        </form>
      )}
    </div>
  )
}
