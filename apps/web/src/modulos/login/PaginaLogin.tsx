import { telonCerrar } from '@/lib/telon';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams, Link } from 'react-router-dom';
import type { LoginResponse } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Icono } from '@/kit';
import { MENSAJES, pedirConfig, type ConfigAcceso } from './api';
import { FormLogin } from './FormLogin';
import { FormSolicitud } from './FormSolicitud';
import { FondoAcceso, PanelMarca } from './Marca';
import { AvisoAcceso, calma, useAviso, useEcg } from './piezas';
import { aplicarTemaAcceso, temaAcceso, useHojaAcceso, LOGO_ACCESO } from './useHojaAcceso';
import { tituloPestana } from '@/marco/marca';

/**
 * Pantalla de acceso = login.php (Ronda 21 «panel dividido», Ronda 31 paneles que cambian de lado) + login.js.
 * Mismo HTML y la misma hoja login.css; el tema de esta pantalla es el suyo (localStorage «theme»).
 */
type Vista = 'login' | 'registro';

export function PaginaLogin() {
  const { estado, iniciarSesion } = useAuth();
  const navegar = useNavigate();
  // La página que pidió el login (RequireAuth, el POS…): solo rutas internas, nunca otra vez el login
  const desde = (useLocation().state as { desde?: string } | null)?.desde ?? '';
  const volver = /^\/(?!\/)/.test(desde) && !/^\/(login|empresa)/.test(desde) ? desde : '';
  const [params] = useSearchParams();
  const [cfg, setCfg] = useState<ConfigAcceso | null>(null);
  const [vista, setVista] = useState<Vista>(params.get('vista') === 'registro' ? 'registro' : 'login');
  // El tema que pondrá useHojaAcceso (no el del CRM, que aún puede estar en el <html> al primer render)
  const [oscuro, setOscuro] = useState(() => temaAcceso() === 'dark');
  const shell = useRef<HTMLElement>(null);
  const tLados = useRef(0);
  const ecg = useEcg();
  const codigo = params.get('ok') ?? params.get('error') ?? '';
  const inicial = MENSAJES[codigo];
  const { aviso, avisar, limpiar } = useAviso(inicial ? { tipo: inicial[0], msg: inicial[1], n: 0 } : null);
  useHojaAcceso('au-body au-body--login', tituloPestana('Acceso'));

  useEffect(() => {
    void pedirConfig().then(setCfg).catch(() => setCfg({
      clinica: { nombre: 'Ecognia', logo: '', logoBlanco: '' },
      registroAbierto: false, captcha: { tipo: '', sitekey: '' }, req: {}, confianzaDias: 0, form: '', recaptchaRecuperar: '', resetMinutos: 30,
    }));
  }, []);
  useEffect(() => {
    if (cfg && !cfg.registroAbierto && vista === 'registro') setVista('login');
  }, [cfg, vista]);

  /** cambiarLados() de login.js: los dos paneles cambian de lado con un desplazamiento (FLIP). */
  const cambiarLados = useCallback((aplicar: () => void) => {
    const el = shell.current;
    const piezas = el ? [el.querySelector<HTMLElement>('.au-brand'), el.querySelector<HTMLElement>('.au-panel')].filter((x): x is HTMLElement => !!x) : [];
    if (!el || piezas.length < 2 || calma() || typeof piezas[0]!.animate !== 'function') return aplicar();
    const antes = piezas.map((p) => p.getBoundingClientRect());
    piezas.forEach((p) => p.getAnimations().forEach((a) => a.cancel()));
    aplicar();
    {
      const despues = piezas.map((p) => p.getBoundingClientRect());
      el.classList.add('is-cambiando');
      piezas.forEach((p, i) => {
        const dx = antes[i]!.left - despues[i]!.left;
        const dy = antes[i]!.top - despues[i]!.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        p.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration: 640, easing: 'cubic-bezier(.34, 1.18, .64, 1)' });
      });
      window.clearTimeout(tLados.current);
      tLados.current = window.setTimeout(() => el.classList.remove('is-cambiando'), 680);
      if (despues[1]!.top < antes[1]!.top && window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const irVista = (v: Vista, enfocar: boolean) => {
    if (v !== vista) {
      // El CSS reordena los paneles con data-vista: se cambia en el acto para medir, y React lo confirma después
      cambiarLados(() => {
        if (shell.current) shell.current.dataset.vista = v;
        setVista(v);
      });
    }
    limpiar();
    const u = new URL(location.href);
    if (v === 'registro') u.searchParams.set('vista', 'registro');
    else u.searchParams.delete('vista');
    ['ok', 'error'].forEach((k) => u.searchParams.delete(k));
    history.replaceState(null, '', u);
    if (enfocar) window.setTimeout(() => shell.current?.querySelector<HTMLInputElement>(`.au-view[data-vista="${v}"] input:not([type=hidden]):not([tabindex="-1"])`)?.focus({ preventScroll: true }), 250);
  };
  const teclaPestana = (e: KeyboardEvent<HTMLButtonElement>, v: Vista) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const otra: Vista = v === 'login' ? 'registro' : 'login';
    shell.current?.querySelector<HTMLButtonElement>(`.au-seg [data-vista="${otra}"]`)?.focus();
    irVista(otra, false);
  };
  const cambiarTema = () => {
    const d = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    aplicarTemaAcceso(d);
    try {
      localStorage.setItem('theme', d);
    } catch {
      /* modo privado */
    }
    setOscuro(d === 'dark');
  };
  const entrar = (r: LoginResponse, ir: string) => {
    // La E sale del logo del login y queda al centro; el sistema la recibe en su menú (lib/telon.ts)
    void telonCerrar(LOGO_ACCESO).then(() => {
      iniciarSesion(r);
      navegar(ir === '/' && volver ? volver : ir, { replace: true }); // pos-5: volver a donde estaba (p. ej. el POS para subir lo vendido)
    });
  };

  if (estado === 'autenticado') return <Navigate to={volver || '/'} replace />;
  const nombre = cfg?.clinica.nombre ?? 'Ecognia';

  return (
    <>
      <FondoAcceso />
      <main className="au-shell" id="auShell" data-vista={vista} ref={shell}>
        <PanelMarca nombre={nombre} logoBlanco={cfg?.clinica.logoBlanco ?? ''} ecg={ecg.ref} />
        <section className="au-panel">
          {cfg?.registroAbierto && (
            <div className="au-seg" role="tablist" aria-label="Elegir acción">
              {(['login', 'registro'] as Vista[]).map((v) => (
                <button key={v} type="button" role="tab" data-vista={v} aria-selected={vista === v} onClick={() => irVista(v, true)} onKeyDown={(e) => teclaPestana(e, v)}>
                  {v === 'login' ? 'Iniciar sesión' : 'Solicitar acceso'}
                </button>
              ))}
              <i className="au-seg__pill" aria-hidden="true" />
            </div>
          )}
          <AvisoAcceso aviso={aviso} />
          {cfg && (
            <div className="au-views">
              <FormLogin cfg={cfg} activo={vista === 'login'} oscuro={oscuro} avisar={avisar} limpiar={limpiar} latir={ecg.latir} entrar={entrar} ir={(r) => navegar(r)} />
              {cfg.registroAbierto && (
                <FormSolicitud
                  cfg={cfg} activo={vista === 'registro'} oscuro={oscuro} avisar={avisar} limpiar={limpiar} latir={ecg.latir}
                  alTerminar={(m) => {
                    irVista('login', false);
                    window.setTimeout(() => avisar('ok', m), 0);
                  }}
                />
              )}
            </div>
          )}
          <p className="mt-4 mb-0 text-center text-xs leading-relaxed text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-2">
            Al entrar aceptas los <Link to="/privacidad#terminos">Términos de uso</Link> y la{' '}
            <Link to="/privacidad#privacidad">Política de privacidad</Link>.{' '}
            <Link to="/privacidad#cookies">Cookies</Link>
          </p>
          <footer className="au-panel__foot">
            <span>© {new Date().getFullYear()} {nombre} · Todos los derechos reservados</span>
            <button type="button" className="au-theme" id="auTheme" aria-label="Cambiar entre tema claro y oscuro" onClick={cambiarTema}>
              <Icono n="moon" className="au-theme__luna" />
              <Icono n="sun" className="au-theme__sol" />
            </button>
          </footer>
        </section>
      </main>
    </>
  );
}
