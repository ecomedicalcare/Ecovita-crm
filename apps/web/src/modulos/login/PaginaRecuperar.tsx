import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { enviar, pedirConfig, type ConfigAcceso, type RespuestaSimple } from './api';
import { Captcha, type CaptchaApi } from '@/components/ecognia/Captcha';
import { BotonAcceso, Campo } from './piezas';
import { TarjetaAcceso } from './TarjetaAcceso';
import { useEnvioSimple } from './useEnvioSimple';
import { FINO } from './clases';

/**
 * «¿Olvidaste tu contraseña?» = recuperar-contrasena.php: usuario o correo y, si la cuenta existe y está activa, un
 * enlace de un solo uso por correo. La respuesta es siempre la misma; reCAPTCHA solo si está configurado.
 */
export function PaginaRecuperar() {
  const { estado } = useAuth();
  const [cfg, setCfg] = useState<ConfigAcceso | null>(null);
  const [usuario, setUsuario] = useState('');
  const [error, setError] = useState(false);
  const captcha = useRef<CaptchaApi>(null);
  const { btn, aviso, avisar, ecg, oculto, enviar: enviarForm } = useEnvioSimple('Enviar enlace');
  useEffect(() => void pedirConfig().then(setCfg).catch(() => undefined), []);

  if (estado === 'autenticado') return <Navigate to="/perfil#security" replace />;

  const alEnviar = (e: FormEvent) => {
    e.preventDefault();
    if (!usuario.trim()) {
      setError(true);
      avisar('err', 'Revisa el campo «Usuario o correo».');
      ecg.latir('is-error', 900);
      return;
    }
    let token = '';
    if (cfg?.recaptchaRecuperar) {
      token = captcha.current?.token() ?? '';
      if (!token) return avisar('warn', 'Marca «No soy un robot» para continuar.');
    }
    void enviarForm(() => enviar<RespuestaSimple>('/api/auth/recuperar', { usuario, captcha: token }), () => captcha.current?.reiniciar('pendiente'));
  };

  return (
    <TarjetaAcceso titulo="¿Olvidaste tu contraseña?" icono="key-round" sub="Te enviaremos un enlace seguro a tu correo para elegir una nueva." aviso={aviso} hilo={ecg.estado}>
      <form noValidate onSubmit={alEnviar}>
        <div className="grid gap-3.5">
          {!oculto && (
            <>
              <Campo
                id="auRecUser" icono="user-round" etiqueta="Usuario o correo" type="text" name="usuario" autoComplete="username" autoCapitalize="none"
                spellCheck={false} maxLength={190} required autoFocus value={usuario} error={error}
                onChange={(e) => { setUsuario(e.target.value); setError(false); ecg.latir('is-rapido', 1600); }}
              />
              {cfg?.recaptchaRecuperar && <Captcha ref={captcha} tipo="recaptcha" sitekey={cfg.recaptchaRecuperar} accion="login" activo boton="Enviar enlace" oscuro={document.documentElement.getAttribute('data-theme') === 'dark'} />}
              <BotonAcceso estado={btn.estado} icono="send" />
            </>
          )}
        </div>
      </form>
      <p className={FINO}>
        El enlace funciona una sola vez y vence en {cfg?.resetMinutos ?? 30} minutos. Si tu cuenta usa Google, también puedes entrar con «Continuar con Google».
      </p>
    </TarjetaAcceso>
  );
}
