import { telonCerrar } from '@/lib/telon';
import { adelantarEntrada } from '@/marco/precarga';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { cn } from '@/lib/utils';
import { Navigate, useLocation, useNavigate, useSearchParams, Link } from 'react-router-dom';
import type { LoginResponse } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Alternar, Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { MENSAJES, pedirConfig, type ConfigAcceso } from './api';
import { FormLogin } from './FormLogin';
import { FormSolicitud } from './FormSolicitud';
import { PanelMarca } from './Marca';
import { AvisoAcceso, calma, useAviso, useEcg } from './piezas';
import { aplicarTemaAcceso, temaAcceso, useHojaAcceso, LOGO_ACCESO } from '@/marco/hojaPublica';
import { MARCA, tituloPestana } from '@/marco/marca';

/**
 * Pantalla de acceso: panel de marca Ecognia y formulario («Iniciar sesión» / «Solicitar acceso»); al cambiar de vista los
 * dos paneles cambian de lado. Tailwind con las piezas del kit (id-5); el tema es el suyo (localStorage «theme»).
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
  useHojaAcceso(tituloPestana('Iniciar sesión'));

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
    const piezas = el ? [el.querySelector<HTMLElement>('[data-panel=marca]'), el.querySelector<HTMLElement>('[data-panel=form]')].filter((x): x is HTMLElement => !!x) : [];
    if (!el || piezas.length < 2 || calma() || typeof piezas[0]!.animate !== 'function') return aplicar();
    const antes = piezas.map((p) => p.getBoundingClientRect());
    piezas.forEach((p) => p.getAnimations().forEach((a) => a.cancel()));
    aplicar();
    {
      const despues = piezas.map((p) => p.getBoundingClientRect());
      el.dataset.cambiando = '';
      piezas.forEach((p, i) => {
        const dx = antes[i]!.left - despues[i]!.left;
        const dy = antes[i]!.top - despues[i]!.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        p.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration: 640, easing: 'cubic-bezier(.34, 1.18, .64, 1)' });
      });
      window.clearTimeout(tLados.current);
      tLados.current = window.setTimeout(() => delete el.dataset.cambiando, 680);
      if (despues[1]!.top < antes[1]!.top && window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const irVista = (v: Vista, enfocar: boolean) => {
    if (v !== vista) {
      // El orden de los paneles depende de la vista: se aplica en el acto (flushSync) para medir antes y después
      cambiarLados(() => {
        if (shell.current) shell.current.dataset.vista = v;
        flushSync(() => setVista(v));
      });
    }
    limpiar();
    const u = new URL(location.href);
    if (v === 'registro') u.searchParams.set('vista', 'registro');
    else u.searchParams.delete('vista');
    ['ok', 'error'].forEach((k) => u.searchParams.delete(k));
    history.replaceState(null, '', u);
    if (enfocar) window.setTimeout(() => shell.current?.querySelector<HTMLInputElement>(`form[data-vista="${v}"] input:not([type=hidden]):not([tabindex="-1"])`)?.focus({ preventScroll: true }), 250);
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
    const destino = ir === '/' && volver ? volver : ir; // pos-5: volver a donde estaba (p. ej. el POS para subir lo vendido)
    adelantarEntrada(destino, r.accessToken); // LAT-007: lo que pide la pantalla baja mientras corre el telón
    void telonCerrar(LOGO_ACCESO).then(() => {
      iniciarSesion(r);
      navegar(destino, { replace: true });
    });
  };

  if (estado === 'autenticado') return <Navigate to={volver || '/'} replace />;

  return (
    <div className="grid min-h-dvh items-start justify-items-center p-3 text-foreground sm:p-5 lg:items-center">
      <main
        id="auShell"
        data-vista={vista}
        ref={shell}
        className="group/acceso relative z-10 grid w-full max-w-130 grid-cols-1 gap-2 rounded-3xl border border-border/80 bg-card/70 p-1.5 shadow-lg backdrop-blur-lg animable:animate-entra sm:p-2 lg:max-w-280 lg:grid-cols-2"
      >
        <PanelMarca hilo={ecg.estado} className={cn('group-data-cambiando/acceso:z-20', vista === 'registro' && 'order-2')} />
        <section data-panel="form" className="relative flex min-w-0 flex-col gap-4 rounded-3xl bg-card px-4 pt-5 pb-3 group-data-cambiando/acceso:z-10 lg:px-7 lg:pt-6">
          {cfg?.registroAbierto && (
            <Alternar
              etiqueta="Elegir acción"
              className="max-w-full self-center xxs:[&_button]:px-2.5 xxs:[&_button]:whitespace-normal"
              valor={vista}
              onCambiar={(v) => irVista(v as Vista, true)}
              opciones={[{ valor: 'login', etiqueta: 'Iniciar sesión' }, { valor: 'registro', etiqueta: 'Solicitar acceso' }]}
            />
          )}
          <AvisoAcceso aviso={aviso} />
          {cfg && (
            <div className="grid">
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
          <p className="mt-2 mb-0 text-center text-xs leading-relaxed text-muted-foreground [&_a]:inline-block [&_a]:py-1.5 [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-2">
            Al entrar aceptas los <Link to="/privacidad#terminos">Términos de uso</Link> y la{' '}
            <Link to="/privacidad#privacidad">Política de privacidad</Link>.{' '}
            <Link to="/privacidad#cookies">Cookies</Link>
          </p>
          <footer className="mt-auto flex items-center justify-between gap-3 pt-1.5 text-xs text-muted-foreground">
            <span>© {new Date().getFullYear()} {MARCA.nombre} · Todos los derechos reservados</span>
            <Button type="button" variant="outline" size="icon" id="auTheme" className="size-11 flex-none rounded-lg" aria-label="Cambiar entre tema claro y oscuro" onClick={cambiarTema}>
              <Icono n="moon" className="size-4 dark:hidden" />
              <Icono n="sun" className="hidden size-4 dark:inline-block" />
            </Button>
          </footer>
        </section>
      </main>
    </div>
  );
}
