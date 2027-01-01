import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { LoginResponse } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { CABEZA, ENLACE, SEPARADOR, VISTA } from './clases';
import { guardarPendiente, pedirLogin, type ConfigAcceso } from './api';
import { BotonLlave } from './BotonLlave';
import { BotonesExternos } from './BotonesExternos';
import { Captcha, type CaptchaApi } from '@/components/ecognia/Captcha';
import { BotonAcceso, Campo, calma, useBoton, type TipoAviso } from './piezas';

/**
 * «Iniciar sesión» de login.php + login.js: usuario o correo y contraseña, Bloq Mayús, «Recordar mi usuario» (SOLO el
 * usuario, en localStorage «au_usuario»), «¿Olvidaste tu contraseña?», verificación humana, botón con sus estados,
 * «Entrar con huella o Face ID» (llave de acceso, acc-1) y «Continuar con Google / Microsoft» (acc-2/acc-3). Con éxito: barrido verde y entra (o pasa al segundo paso).
 */
interface Props {
  cfg: ConfigAcceso;
  activo: boolean;
  oscuro: boolean;
  avisar: (t: TipoAviso, m: string) => void;
  limpiar: () => void;
  latir: (e: 'is-rapido' | 'is-error' | 'is-ok' | null, ms?: number) => void;
  entrar: (r: LoginResponse, ir: string) => void;
  ir: (ruta: string) => void;
}

const leerRecordado = () => {
  try {
    return localStorage.getItem('au_usuario') ?? '';
  } catch {
    return '';
  }
};

export function FormLogin({ cfg, activo, oscuro, avisar, limpiar, latir, entrar, ir }: Props) {
  const [usuario, setUsuario] = useState(leerRecordado);
  const [pass, setPass] = useState('');
  const [recordar, setRecordar] = useState(() => leerRecordado() !== '');
  const [caps, setCaps] = useState(false);
  const [errores, setErrores] = useState<{ u?: boolean; p?: boolean }>({});
  const btn = useBoton('Entrar');
  const captcha = useRef<CaptchaApi>(null);
  const inUser = useRef<HTMLInputElement>(null);
  const inPass = useRef<HTMLInputElement>(null);
  const TS = cfg.captcha.tipo === 'turnstile';

  useEffect(() => {
    if (!activo) return;
    const t = window.setTimeout(() => {
      const en = document.activeElement; // quien ya está en un campo sigue ahí: si no, parte de su contraseña caía en «Usuario»
      if (en !== inUser.current && en !== inPass.current) (usuario ? inPass.current : inUser.current)?.focus({ preventScroll: true });
    }, 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activo]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (btn.estado.e === 'is-loading' || btn.estado.e === 'is-ok') return;
    const u = { u: !usuario.trim(), p: !pass.trim() };
    setErrores(u);
    if (u.u || u.p) {
      (u.u ? inUser.current : inPass.current)?.focus();
      avisar('err', `Revisa el campo «${u.u ? 'Usuario o correo' : 'Contraseña'}».`);
      latir('is-error', 900);
      return;
    }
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
    btn.poner('is-loading', 'Entrando…');
    let d;
    try {
      d = await pedirLogin({ usuario, password: pass, captcha: token });
    } catch {
      btn.poner(null);
      avisar('err', 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
      return;
    }
    if (d.success || 'requiere_2fa' in d) {
      try {
        if (recordar) localStorage.setItem('au_usuario', usuario.trim());
        else localStorage.removeItem('au_usuario');
      } catch {
        /* nada */
      }
      btn.poner('is-ok', 'requiere_2fa' in d ? 'Falta un paso…' : 'Entrando…');
      latir('is-ok');
      window.setTimeout(() => {
        if ('requiere_2fa' in d) {
          guardarPendiente(d.pendiente, d.expira);
          ir(d.ir);
        } else if (d.success) entrar(d, d.ir);
      }, calma() ? 150 : 450);
      return;
    }
    const pendiente = d.codigo === 'pendiente' || d.codigo === 'verificar_correo';
    btn.momento('is-err', d.codigo === 'credenciales' ? 'Datos incorrectos' : d.codigo === 'recaptcha' ? (TS ? 'Verifica de nuevo' : 'Marca la casilla') : 'No se pudo entrar', 1400);
    if (d.codigo !== 'recaptcha') avisar(pendiente ? 'warn' : 'err', d.error || 'No se pudo iniciar sesión.');
    latir('is-error', 900);
    // La marca ya se gastó en el servidor: hay que verificar otra vez
    if (d.codigo === 'recaptcha') captcha.current?.reiniciar(d.captcha === 'vencida' ? 'vencida' : 'falta', d.error);
    else captcha.current?.reiniciar('repetir');
    if (!pendiente && d.codigo !== 'recaptcha') {
      setPass('');
      inPass.current?.focus();
    }
  };

  const capsLock = (e: React.KeyboardEvent<HTMLInputElement>) => e.getModifierState && setCaps(e.getModifierState('CapsLock'));

  return (
    <form className={VISTA} id="auLogin" noValidate data-vista="login" hidden={!activo} onSubmit={enviar}>
      <header className={CABEZA}>
        <h2>Te damos la bienvenida</h2>
        <p>Ingresa con tu usuario o correo.</p>
      </header>
      <Campo
        ref={inUser} id="auUser" icono="user-round" etiqueta="Usuario o correo" type="text" name="username" autoComplete="username"
        autoCapitalize="none" spellCheck={false} maxLength={190} required value={usuario} error={errores.u}
        onChange={(e) => { setUsuario(e.target.value); setErrores((x) => ({ ...x, u: false })); latir('is-rapido', 1600); }}
      />
      <Campo
        ref={inPass} id="auPass" icono="lock-keyhole" etiqueta="Contraseña" type="password" name="password" autoComplete="current-password"
        maxLength={200} required ojo value={pass} error={errores.p} onKeyDown={capsLock} onKeyUp={capsLock}
        onChange={(e) => { setPass(e.target.value); setErrores((x) => ({ ...x, p: false })); latir('is-rapido', 1600); }}
      />
      <p className="-mt-1 mb-0 flex items-center gap-1.5 text-xs font-semibold text-aviso-texto" id="auCaps" hidden={!caps}>
        <Icono n="arrow-big-up" className="size-4" /> Bloq Mayús está activado
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-sm">
        <Casilla id="auRecordar" etiqueta="Recordar mi usuario" checked={recordar} onCheckedChange={(v) => setRecordar(v === true)} className="items-center [&_label]:py-1.5" />
        <a className={ENLACE} href="/recuperar-contrasena" onClick={(e) => { e.preventDefault(); ir('/recuperar-contrasena'); }}>
          ¿Olvidaste tu contraseña?
        </a>
      </div>
      {cfg.captcha.tipo && <Captcha ref={captcha} tipo={cfg.captcha.tipo} sitekey={cfg.captcha.sitekey} accion="login" activo={activo} boton="Ingresar" oscuro={oscuro} />}
      <BotonAcceso estado={btn.estado} icono="arrow-right" id="auBtnLogin" />
      <div className={SEPARADOR}>o</div>
      <BotonLlave avisar={avisar} limpiar={limpiar} latir={latir} entrar={entrar} />
      <BotonesExternos externos={cfg.externos} />
    </form>
  );
}
