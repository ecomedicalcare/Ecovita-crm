import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { LoginResponse } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { Button } from '@/components/ui/button';
import { CABEZA, ENLACE, SEPARADOR, VISTA } from './clases';
import { guardarPendiente, pedirLogin, type ConfigAcceso } from './api';
import { BotonLlave } from './BotonLlave';
import { Captcha, type CaptchaApi } from './Captcha';
import { BotonAcceso, Campo, calma, useBoton, type TipoAviso } from './piezas';

/**
 * «Iniciar sesión» de login.php + login.js: usuario o correo y contraseña, Bloq Mayús, «Recordar mi usuario» (SOLO el
 * usuario, en localStorage «au_usuario»), «¿Olvidaste tu contraseña?», verificación humana, botón con sus estados,
 * «Entrar con huella o Face ID» (llave de acceso, acc-1) y «Continuar con Google». Con éxito: barrido verde y entra (o pasa al segundo paso).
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
  const btn = useBoton('Ingresar');
  const captcha = useRef<CaptchaApi>(null);
  const inUser = useRef<HTMLInputElement>(null);
  const inPass = useRef<HTMLInputElement>(null);
  const TS = cfg.captcha.tipo === 'turnstile';

  useEffect(() => {
    if (!activo) return;
    const t = window.setTimeout(() => (usuario ? inPass.current : inUser.current)?.focus({ preventScroll: true }), 300);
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
        <h2>Bienvenido de nuevo</h2>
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
      <Button asChild variant="outline" className="h-12 rounded-xl text-sm font-bold text-foreground">
        <a href="/api/auth/google" data-google>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" />
          <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
          <path fill="#FBBC05" d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z" />
          <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.167 6.656 3.58 9 3.58z" />
        </svg>
        Continuar con Google
        </a>
      </Button>
    </form>
  );
}
