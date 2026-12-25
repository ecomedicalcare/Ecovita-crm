import { useRef, useState, type FormEvent } from 'react';
import { pedirRegistro, type ConfigAcceso } from './api';
import { Captcha, type CaptchaApi } from '@/components/ecognia/Captcha';
import { Medidor, evaluar } from './Medidor';
import { BotonAcceso, Campo, Trampa, useBoton, type TipoAviso } from './piezas';
import { CABEZA, FINO, VISTA } from './clases';

/**
 * «Solicitar acceso» de login.php + login.js: nombre, correo, usuario, contraseña con medidor, confirmación, área o
 * cargo, campo trampa y verificación humana. Valida antes de enviar (con los mismos mensajes); con éxito limpia el
 * formulario, vuelve a «Iniciar sesión» y muestra el aviso.
 */
interface Props {
  cfg: ConfigAcceso;
  activo: boolean;
  oscuro: boolean;
  avisar: (t: TipoAviso, m: string) => void;
  limpiar: () => void;
  latir: (e: 'is-rapido' | 'is-error' | 'is-ok' | null, ms?: number) => void;
  alTerminar: (mensaje: string) => void;
}

const VACIO = { nombre: '', email: '', usuario: '', password: '', password2: '', nota: '', sitio_web: '' };
type Campos = typeof VACIO;
const ETIQUETAS: Record<string, string> = { nombre: 'Nombre completo', email: 'Correo', usuario: 'Usuario', password: 'Contraseña', password2: 'Repite la contraseña' };

export function FormSolicitud({ cfg, activo, oscuro, avisar, limpiar, latir, alTerminar }: Props) {
  const [v, setV] = useState<Campos>(VACIO);
  const [err, setErr] = useState<Partial<Record<keyof Campos, boolean>>>({});
  const btn = useBoton('Enviar solicitud');
  const captcha = useRef<CaptchaApi>(null);
  const refs = useRef<Partial<Record<keyof Campos, HTMLInputElement | null>>>({});
  const TS = cfg.captcha.tipo === 'turnstile';
  const ctx = [v.usuario, v.email, v.nombre];
  const pwdOk = evaluar(v.password, cfg.req, ctx).ok;

  const cambiar = (k: keyof Campos) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErr((x) => ({ ...x, [k]: false }));
    latir('is-rapido', 1600);
  };

  /** validar de login.js: requeridos, correo, patrón del usuario, medidor y confirmación. */
  const validar = () => {
    const malo: Partial<Record<keyof Campos, boolean>> = {
      nombre: !v.nombre.trim(),
      email: !v.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email),
      usuario: !v.usuario.trim() || !/^(?:[A-Za-z0-9._]{3,40})$/.test(v.usuario),
      password: !v.password.trim() || !pwdOk,
      password2: !v.password2.trim() || v.password2 !== v.password,
    };
    setErr(malo);
    const primero = (Object.keys(malo) as (keyof Campos)[]).find((k) => malo[k]);
    if (!primero) return true;
    refs.current[primero]?.focus();
    let msg = `Revisa el campo «${ETIQUETAS[primero]}».`;
    if (primero === 'password') msg = 'La contraseña todavía no cumple todos los requisitos.';
    if (primero === 'password2') msg = 'Las contraseñas no coinciden.';
    if (primero === 'usuario') msg = 'El usuario debe tener 3 a 40 caracteres: letras, números, punto o guion bajo.';
    avisar('err', msg);
    latir('is-error', 900);
    return false;
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (btn.estado.e === 'is-loading' || btn.estado.e === 'is-ok' || !validar()) return;
    let token = '';
    if (cfg.captcha.tipo) {
      token = captcha.current?.token() ?? '';
      if (!token) {
        btn.momento(null, TS ? 'Verifica primero' : 'Marca la casilla primero', 1800);
        latir('is-error', 900);
        return;
      }
    }
    limpiar();
    btn.poner('is-loading', 'Enviando…');
    let d;
    try {
      d = await pedirRegistro({ ...v, captcha: token, form: cfg.form });
    } catch {
      btn.poner(null);
      avisar('err', 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
      return;
    }
    if (d.success) {
      btn.poner(null);
      setV(VACIO);
      setErr({});
      captcha.current?.reiniciar('pendiente');
      alTerminar(d.mensaje || 'Solicitud enviada. Revisa tu correo.');
      latir('is-ok', 1600);
      return;
    }
    btn.momento('is-err', d.codigo === 'recaptcha' ? (TS ? 'Verifica de nuevo' : 'Marca la casilla') : 'Revisa los datos', 1400);
    if (d.codigo !== 'recaptcha') avisar('err', d.error || 'No se pudo enviar la solicitud.');
    latir('is-error', 900);
    if (d.codigo === 'recaptcha') captcha.current?.reiniciar(d.captcha === 'vencida' ? 'vencida' : 'falta', d.error);
    else captcha.current?.reiniciar('repetir');
  };

  const r = (k: keyof Campos) => (el: HTMLInputElement | null) => {
    refs.current[k] = el;
  };
  const igualOk = v.password2.length > 0 && v.password2 === v.password;
  const igualMal = v.password2.length > 0 && !igualOk && v.password2.length >= v.password.length;

  return (
    <form className={VISTA} id="auRegistro" noValidate data-vista="registro" hidden={!activo} onSubmit={enviar}>
      <Trampa>
        <label>
          Sitio web <input type="text" name="sitio_web" tabIndex={-1} autoComplete="off" value={v.sitio_web} onChange={cambiar('sitio_web')} />
        </label>
      </Trampa>
      <header className={CABEZA}>
        <h2>Solicitar acceso</h2>
        <p>Tu cuenta quedará pendiente hasta que un administrador la apruebe.</p>
      </header>
      <Campo ref={r('nombre')} id="auRegNombre" icono="id-card" etiqueta="Nombre completo" type="text" name="nombre" autoComplete="name" maxLength={120} required value={v.nombre} error={err.nombre} onChange={cambiar('nombre')} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo ref={r('email')} id="auRegEmail" icono="mail" etiqueta="Correo" type="email" name="email" autoComplete="email" maxLength={190} required value={v.email} error={err.email} onChange={cambiar('email')} />
        <Campo ref={r('usuario')} id="auRegUser" icono="at-sign" etiqueta="Usuario" type="text" name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={40} pattern="[A-Za-z0-9._]{3,40}" required value={v.usuario} error={err.usuario} onChange={cambiar('usuario')} />
      </div>
      <Campo ref={r('password')} id="auRegPass" icono="key-round" etiqueta="Contraseña" type="password" name="password" autoComplete="new-password" maxLength={72} required ojo value={v.password} error={err.password} ok={pwdOk && v.password.length > 0} onChange={cambiar('password')} />
      <Medidor id="auRegMedidor" pwd={v.password} req={cfg.req} ctx={ctx} />
      <Campo ref={r('password2')} id="auRegPass2" icono="shield-check" etiqueta="Repite la contraseña" type="password" name="password2" autoComplete="new-password" maxLength={72} required value={v.password2} error={err.password2 || igualMal} ok={igualOk} onChange={cambiar('password2')} />
      <Campo id="auRegNota" icono="briefcase-medical" etiqueta="Área o cargo (opcional)" type="text" name="nota" maxLength={255} value={v.nota} onChange={cambiar('nota')} />
      {cfg.captcha.tipo && <Captcha ref={captcha} tipo={cfg.captcha.tipo} sitekey={cfg.captcha.sitekey} accion="registro" activo={activo} boton="Enviar solicitud" oscuro={oscuro} />}
      <BotonAcceso estado={btn.estado} icono="send" id="auBtnReg" />
      <p className={FINO}>Te pediremos confirmar tu correo. Nadie del centro te pedirá nunca tu contraseña.</p>
    </form>
  );
}
