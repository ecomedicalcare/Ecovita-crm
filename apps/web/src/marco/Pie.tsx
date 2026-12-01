import { useEffect, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { logoO, MARCA } from './marca';
import { Roadmap } from './barra/Roadmap';
import { MODULOS_MENU, puedeVer, rutaDe } from './catalogo';
import { useMarco } from './useDatosMarco';

/**
 * Pie global = includes/footer.php (v6.0): marca real de la clínica (logo, nombre, eslogan, RNC, teléfono, correo),
 * versión del CRM y «En línea»; enlaces Sistema (según permisos) / Soporte / Legal; barra inferior con © , contacto,
 * pista del buscador (Ctrl/⌘ K) y cerrar sesión; botón «volver arriba» (aparece pasados 600 px).
 * Estilos con Tailwind (plan CSS propio, fase B1). `eco-footer` queda solo como gancho del vidrio de Personalizar
 * (fondo, borde y sombra del marco, kit/estilos/marco-vidrio) hasta la fase B4.
 */
const CRM_VERSION = 'v3.0';
const SISTEMA = ['dashboard', 'agenda', 'pacientes', 'medicos', 'certificados', 'pacs'];
const SOPORTE: [string, string, string][] = [
  ['life-buoy', 'Centro de ayuda', '/ayuda'],
  ['message-circle-question', 'Preguntas frecuentes', '/ayuda#faq'],
  ['keyboard', 'Atajos de teclado', '/ayuda#atajos'],
  ['sparkles', 'Novedades', '/ayuda#novedades'],
  ['headset', 'Contacto', '/ayuda#contacto'],
];
const LEGAL: [string, string, string][] = [
  ['shield-check', 'Política de privacidad', '/privacidad#privacidad'],
  ['database', 'Protección de datos', '/privacidad#datos'],
  ['file-text', 'Términos de uso', '/privacidad#terminos'],
  ['cookie', 'Política de cookies', '/privacidad#cookies'],
];
const esMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const REDUCIDO = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function VolverArriba() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const ver = () => setOn(window.scrollY > 600);
    window.addEventListener('scroll', ver, { passive: true });
    ver();
    return () => window.removeEventListener('scroll', ver);
  }, []);
  return (
    <button
      type="button"
      id="ecoToTop"
      aria-label="Volver arriba"
      title="Volver arriba"
      onClick={() => window.scrollTo({ top: 0, behavior: REDUCIDO ? 'auto' : 'smooth' })}
      className={cn(
        'fixed right-5 bottom-5 z-900 grid size-11 cursor-pointer place-items-center rounded-2xl border border-border bg-card/90 text-muted-foreground shadow-lg backdrop-blur-md transition duration-300 hover:text-primary max-sm:right-3.5 max-sm:bottom-3.5 dark:hover:text-primary-claro print:hidden [&_.crm-ico]:size-5',
        on ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-3.5 scale-90 opacity-0',
      )}
    >
      <Icono n="arrow-up" />
    </button>
  );
}

const enlace =
  '-ml-2 inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground no-underline transition hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring animable:hover:translate-x-0.5 [&_.crm-ico]:size-3.75 [&_.crm-ico]:shrink-0';
const enlaceAbajo =
  'inline-flex items-center gap-1.5 text-muted-foreground no-underline transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&_.crm-ico]:size-3.5';

const Lista = ({ titulo, items }: { titulo: string; items: [string, string, string][] }) => (
  <div className="min-w-40 max-sm:min-w-0">
    <h3 className="mt-0 mb-3.5 text-xs font-bold tracking-widest text-muted-foreground uppercase">{titulo}</h3>
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {items.map(([i, l, r]) => (
        <li key={l}>
          <Link to={r} className={enlace}>
            <Icono n={i} />
            {l}
          </Link>
        </li>
      ))}
    </ul>
  </div>
);

export function Pie() {
  const { usuario, salir } = useAuth();
  const pie = useMarco()?.pie;
  const [logoRoto, setLogoRoto] = useState(false);
  const acceso = { permisos: usuario?.permisos ?? [], rol: usuario?.rol };
  const sistema = MODULOS_MENU.filter((m) => SISTEMA.includes(m.k) && puedeVer(m, acceso));
  const marca = pie?.marca ?? 'Ecomedicc';
  const tel = (pie?.telefono ?? '').replace(/[^0-9+]/g, '');
  const alSalir = (e: MouseEvent) => {
    e.preventDefault();
    void salir();
  };
  const logo = 'size-10.5 shrink-0 rounded-xl object-contain';

  return (
    <>
      <footer
        className="eco-footer relative isolate mt-12 mb-5 overflow-hidden rounded-3xl text-muted-foreground max-md:mt-8 max-md:mb-4 max-md:rounded-2xl print:hidden"
        role="contentinfo"
      >
        <span className="crm-flow" aria-hidden="true" />
        <div className="mx-auto flex max-w-350 flex-wrap items-start gap-12 px-8 pt-9 pb-6.5 max-md:flex-col max-md:gap-7 max-md:px-5 max-md:pt-6.5 max-md:pb-5">
          <div className="min-w-55 shrink grow-0 basis-70 max-md:min-w-0 max-md:basis-auto">
            <div className="mb-3.5 flex items-center gap-3">
              {pie?.logo ? (
                !logoRoto && (
                  <img
                    src={logoO(pie.logo, MARCA.icono)}
                    alt=""
                    className={logo}
                    loading="lazy"
                    onError={() => setLogoRoto(true)}
                  />
                )
              ) : (
                <>
                  <img src={MARCA.letra} alt="" className={cn(logo, 'eco-solo-claro')} />
                  <img src={MARCA.letraOscuro} alt="" className={cn(logo, 'eco-solo-oscuro rounded-none')} />
                </>
              )}
              <div>
                <span className="block text-lg leading-tight font-bold tracking-tight text-foreground">{marca}</span>
                <span className="block text-xs font-bold tracking-widest text-primary uppercase dark:text-primary-claro">
                  CRM clínico
                </span>
              </div>
            </div>
            <p className="mt-0 mb-3.5 max-w-xs text-sm leading-relaxed">
              {pie?.slogan || 'Agenda, expediente clínico, estudios y certificados en un solo lugar.'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <span
                className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-bold tracking-wider uppercase"
                title="Versión del CRM"
              >
                {CRM_VERSION}
              </span>
              <Roadmap />
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-ok/25 bg-ok/10 px-2.5 py-0.5 text-xs font-bold text-foreground"
                title="Sesión activa y servidor respondiendo"
              >
                <i className="relative size-1.75 rounded-full bg-ok">
                  <i className="absolute inset-0 rounded-full bg-ok opacity-75 motion-safe:animate-ping" />
                </i>
                En línea
              </span>
            </div>
          </div>

          <nav
            className="flex flex-1 flex-wrap justify-end gap-10 max-lg:justify-start max-lg:gap-8 max-md:gap-6 max-sm:flex-col"
            aria-label="Navegación del pie de página"
          >
            <Lista titulo="Sistema" items={sistema.map((m) => [m.i, m.l, rutaDe(m)])} />
            <Lista titulo="Soporte" items={SOPORTE} />
            <Lista titulo="Legal" items={LEGAL} />
          </nav>
        </div>

        <div className="mx-auto flex max-w-350 flex-wrap items-center justify-between gap-4 border-t border-dashed border-border px-8 py-3.5 max-md:flex-col max-md:items-start max-md:gap-2 max-md:px-5">
          <p className="m-0 text-xs">
            © {new Date().getFullYear()} {marca}
            {pie?.rnc ? ` · RNC ${pie.rnc}` : ''} — Todos los derechos reservados.
          </p>
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs">
            {tel !== '' && (
              <a href={`tel:${tel}`} className={enlaceAbajo}>
                <Icono n="phone" />
                {pie?.telefono}
              </a>
            )}
            {pie?.email && (
              <a href={`mailto:${pie.email}`} className={enlaceAbajo}>
                <Icono n="mail" />
                {pie.email}
              </a>
            )}
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring max-md:hidden"
              onClick={() => document.getElementById('headerSearchInput')?.focus()}
              title="Abrir el buscador"
            >
              <kbd className="rounded-md border border-border bg-muted px-1.5 py-px font-mono text-xs font-bold text-muted-foreground">
                {esMac ? '⌘ K' : 'Ctrl K'}
              </kbd>{' '}
              buscar
            </button>
            <a
              href="/login"
              data-no-progreso
              className={cn(enlaceAbajo, 'hover:text-destructive-texto')}
              onClick={alSalir}
            >
              <Icono n="log-out" />
              Cerrar sesión
            </a>
          </div>
        </div>
      </footer>
      <VolverArriba />
    </>
  );
}
