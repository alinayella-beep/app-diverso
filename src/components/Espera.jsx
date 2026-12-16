import { api, useStore } from '../lib/store'
import logo from '../assets/logo.png'

export default function Espera() {
  const { user } = useStore()
  return (
    <div className="login">
      <img src={logo} alt="DIVERSO Desarrollos" className="login-logo" />
      <div className="login-box">
        {user.estado === 'bloqueado' ? (
          <p>Tu cuenta no tiene acceso a la app. Si creés que es un error, hablá con Ali.</p>
        ) : (
          <>
            <p><b>¡Hola {user.nombre}!</b></p>
            <p>Tu cuenta ya está creada. Falta que Ali la apruebe y te sume a las obras. Cuando lo haga, tocá el botón de abajo.</p>
            <button className="btn btn-big" onClick={() => api.recargar()}>Ya me aprobaron, entrar</button>
          </>
        )}
        <button className="link claro" onClick={() => api.logout()}>Salir</button>
      </div>
    </div>
  )
}
