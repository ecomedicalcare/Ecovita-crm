import { useEffect } from 'react';
import { restaurarTema } from '@/kit';
import { telonAbrir } from '@/lib/telon';

/**
 * Las pantallas de acceso del CRM (login.php, verificar-2fa.php…) cargan SOLO login.css y la fuente Plus Jakarta Sans,
 * con <body class="au-body"> y su propio tema (localStorage «theme»; si no hay, el del sistema). login.css trae reglas
 * globales (tamaño de los íconos, box-sizing…), así que aquí se pone al abrir la pantalla y se QUITA al salir:
 * la hoja queda tal cual y no cambia nada del resto de la app.
 */
const hojas = Object.entries(import.meta.glob('./estilos/*.css', { query: '?url', import: 'default', eager: true }) as Record<string, string>)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, url]) => url);
/** Dónde está el logo en las pantallas de acceso (login y tarjetas): ahí llega y de ahí sale la E del telón. */
export const LOGO_ACCESO = '.au-brand__logo img, .au-brand__logo, .au-card__brand img';
const FUENTE = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';

/** Tema de las pantallas de acceso (el script corto del <head> de login.php). */
export function temaAcceso(): 'dark' | 'light' {
  try {
    const t = localStorage.getItem('theme');
    if (t === 'dark' || t === 'light') return t;
  } catch {
    /* modo privado */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function aplicarTemaAcceso(t: 'dark' | 'light') {
  if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
}

export function useHojaAcceso(claseBody: string, titulo: string) {
  useEffect(() => {
    const nodos: HTMLLinkElement[] = [];
    const link = (href: string, rel = 'stylesheet') => {
      const l = document.createElement('link');
      l.rel = rel;
      l.href = href;
      document.head.appendChild(l);
      nodos.push(l);
      return l;
    };
    link('https://fonts.googleapis.com', 'preconnect');
    link(FUENTE);
    // La pantalla no se muestra hasta tener sus hojas (antes se veía un instante sin estilos: la E gigante). Cuando
    // están, el telón —si venía puesto— lleva la E al logo de la pantalla y la descubre.
    let vivo = true;
    document.documentElement.classList.add('au-cargando');
    const listo = () => {
      if (!vivo) return;
      vivo = false;
      document.documentElement.classList.remove('au-cargando');
      requestAnimationFrame(() => void telonAbrir(LOGO_ACCESO));
    };
    const esperas = hojas.map((h) => new Promise<void>((ok) => {
      const l = link(h);
      l.addEventListener('load', () => ok(), { once: true });
      l.addEventListener('error', () => ok(), { once: true });
    }));
    void Promise.all(esperas).then(listo);
    const tope = window.setTimeout(listo, 2500);
    const clases = claseBody.split(' ').filter(Boolean);
    document.body.classList.add(...clases);
    // En el CRM la tarjeta es hija directa de <body class="au-body"> (grid centrado): #root no debe formar caja
    const raiz = document.getElementById('root');
    const displayAntes = raiz?.style.display ?? '';
    if (raiz) raiz.style.display = 'contents';
    aplicarTemaAcceso(temaAcceso());
    const tituloAntes = document.title;
    document.title = titulo;
    return () => {
      vivo = false;
      window.clearTimeout(tope);
      document.documentElement.classList.remove('au-cargando');
      nodos.forEach((n) => n.remove());
      document.body.classList.remove(...clases);
      if (raiz) raiz.style.display = displayAntes;
      document.title = tituloAntes;
      restaurarTema();
    };
  }, [claseBody, titulo]);
}
