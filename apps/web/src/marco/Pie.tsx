import { useEffect, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { Icono } from '@/kit';
import { logoO, MARCA } from './marca';
import { Roadmap } from './barra/Roadmap';
import { MODULOS_MENU, puedeVer, rutaDe } from './catalogo';
import { useMarco } from './useDatosMarco';

/**
 * Pie global = includes/footer.php (v6.0): marca real de la clínica (logo, nombre, eslogan, RNC, teléfono, correo),
 * versión del CRM y «En línea»; enlaces Sistema (según permisos) / Soporte / Legal; barra inferior con © , contacto,
 * pista del buscador (Ctrl/⌘ K) y cerrar sesión; botón «volver arriba» (aparece pasados 600 px).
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
    <button type="button" className={`eco-totop${on ? ' is-on' : ''}`} id="ecoToTop" aria-label="Volver arriba" title="Volver arriba" onClick={() => window.scrollTo({ top: 0, behavior: REDUCIDO ? 'auto' : 'smooth' })}>
      <Icono n="arrow-up" />
    </button>
  );
}

const Lista = ({ titulo, items }: { titulo: string; items: [string, string, string][] }) => (
  <div className="eco-footer__nav-group">
    <h3 className="eco-footer__nav-title">{titulo}</h3>
    <ul className="eco-footer__nav-list">
      {items.map(([i, l, r]) => (
        <li key={l}>
          <Link to={r}>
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

  return (
    <>
      <footer className="eco-footer" role="contentinfo">
        <span className="crm-flow" aria-hidden="true" />
        <div className="eco-footer__inner">
          <div className="eco-footer__brand">
            <div className="eco-footer__logo-wrap">
              {pie?.logo ? (
                !logoRoto && <img src={logoO(pie.logo, MARCA.icono)} alt="" className="eco-footer__logo" loading="lazy" onError={() => setLogoRoto(true)} />
              ) : (
                <>
                  <img src={MARCA.letra} alt="" className="eco-footer__logo eco-solo-claro" />
                  <img src={MARCA.letraOscuro} alt="" className="eco-footer__logo eco-solo-oscuro" />
                </>
              )}
              <div>
                <span className="eco-footer__brand-name">{marca}</span>
                <span className="eco-footer__brand-sub">CRM clínico</span>
              </div>
            </div>
            <p className="eco-footer__tagline">{pie?.slogan || 'Agenda, expediente clínico, estudios y certificados en un solo lugar.'}</p>
            <div className="eco-footer__chips">
              <span className="eco-footer__version" title="Versión del CRM">{CRM_VERSION}</span>
              <Roadmap />
              <span className="eco-footer__status" title="Sesión activa y servidor respondiendo">
                <i /> En línea
              </span>
            </div>
          </div>

          <nav className="eco-footer__nav" aria-label="Navegación del pie de página">
            <Lista titulo="Sistema" items={sistema.map((m) => [m.i, m.l, rutaDe(m)])} />
            <Lista titulo="Soporte" items={SOPORTE} />
            <Lista titulo="Legal" items={LEGAL} />
          </nav>
        </div>

        <div className="eco-footer__bottom">
          <p className="eco-footer__copy">
            © {new Date().getFullYear()} {marca}
            {pie?.rnc ? ` · RNC ${pie.rnc}` : ''} — Todos los derechos reservados.
          </p>
          <div className="eco-footer__bottom-links">
            {tel !== '' && (
              <a href={`tel:${tel}`}>
                <Icono n="phone" />
                {pie?.telefono}
              </a>
            )}
            {pie?.email && (
              <a href={`mailto:${pie.email}`}>
                <Icono n="mail" />
                {pie.email}
              </a>
            )}
            <button type="button" className="eco-footer__kbd" onClick={() => document.getElementById('headerSearchInput')?.focus()} title="Abrir el buscador">
              <kbd className="eco-footer__kbd-k">{esMac ? '⌘ K' : 'Ctrl K'}</kbd> buscar
            </button>
            <a href="/login" data-no-progreso className="eco-footer__logout" onClick={alSalir}>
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
