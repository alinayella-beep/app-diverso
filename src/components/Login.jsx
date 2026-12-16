import { useState } from 'react'
import { api, modo, useStore } from '../lib/store'
import logo from '../assets/logo.png'

export default function Login() {
  const { perfiles } = useStore()
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  async function entrar(e) {
    e.preventDefault()
    setError(''); setCargando(true)
    try { await api.login(email.trim(), pass) } catch (err) { setError(err.message) } finally { setCargando(false) }
  }

  return (
    <div className="login">
      <img src={logo} alt="DIVERSO Desarrollos" className="login-logo" />
      <h1>Caja escribanía</h1>
      {modo === 'demo' ? (
        <div className="login-box">
          <p>Modo prueba. Elegí con quién querés entrar:</p>
          {Object.values(perfiles).map((p) => (
            <button key={p.id} className="btn btn-big" onClick={() => api.login(p.id)}>
              Entrar como {p.nombre}
            </button>
          ))}
        </div>
      ) : (
        <form className="login-box" onSubmit={entrar}>
          <input type="email" placeholder="Mail" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          <input type="password" placeholder="Contraseña" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" required />
          {error && <div className="error">{error}</div>}
          <button className="btn btn-big" disabled={cargando}>{cargando ? 'Entrando…' : 'Entrar'}</button>
        </form>
      )}
    </div>
  )
}
