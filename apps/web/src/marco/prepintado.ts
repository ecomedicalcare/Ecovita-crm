/**
 * Lo que el script corto del inicio de sidebar.php hace ANTES de pintar (Rondas 57 y 61), salvo el tema, que ya aplica
 * iniciarTema del kit con la misma regla:
 * · html.crm-sin-anim: sin transiciones del menú hasta que la página terminó de cargar (lo quita crm-nav.js).
 * · Preferencias de «Personalizar» guardadas en localStorage «crmPrefs» → data-shell="v2", data-pal, data-side,
 * data-density, data-container, data-current, data-motion y data-glass (el estilo nuevo vive bajo esos atributos).
 * · La capa de la corriente de fondo (.crm-bg-flow) como primer hijo del <body>.
 * El estado fijado/colapsado del menú lo lee useEstadoBarra al crear la barra, así que tampoco se desliza al cargar.
 */
import { aplicarColoresCorriente, montarCorriente } from './corriente';
import { pintarApariencia, type Apariencia } from './personalizar/estilos';

export interface PreferenciasCrm extends Apariencia {
  menu?: import('@ecovita/shared').MenuPz;
  graficos?: import('@ecovita/shared').GraficosPz;
  listas?: import('@ecovita/shared').ListasPz;
  tema?: string;
  paleta?: string;
  sidebar?: string;
  sb_activo?: string;
  densidad?: string;
  contenedor?: string;
  tamano?: string;
  navegacion?: string;
  corriente?: boolean;
  corriente_fx?: import('@ecovita/shared').CorrientePz;
  movimiento?: boolean;
  vidrio?: boolean;
}

export function leerPreferencias(): PreferenciasCrm {
  try {
    return (JSON.parse(localStorage.getItem('crmPrefs') || '{}') as PreferenciasCrm) || {};
  } catch {
    return {};
  }
}

export function aplicarPreferencias(p: PreferenciasCrm = leerPreferencias()) {
  const d = document.documentElement;
  d.setAttribute('data-shell', 'v2');
  d.setAttribute('data-pal', p.paleta || 'ecognia');
  d.setAttribute('data-side', p.paleta === 'marino' ? 'marino' : p.sidebar || 'vidrio');
  d.setAttribute('data-sb', p.sb_activo === 'paleta' || p.sb_activo === 'boton' ? p.sb_activo : 'suave');
  d.setAttribute('data-density', p.densidad || 'comoda');
  d.setAttribute('data-container', p.contenedor || 'fluido');
  d.setAttribute('data-tamano', p.tamano === 'grande' ? 'grande' : 'normal');
  d.setAttribute('data-nav', p.navegacion === 'apps' ? 'apps' : 'lateral'); // map-1: sin parpadeo del menú lateral
  d.setAttribute('data-current', p.corriente === false ? 'off' : 'on');
  d.setAttribute('data-motion', p.movimiento === false ? 'off' : 'on');
  d.setAttribute('data-glass', p.vidrio === false ? 'off' : 'on');
  pintarApariencia(p);
  aplicarColoresCorriente(p.corriente_fx);
  montarCorriente(p.corriente_fx?.estilo);
  // Página de listado (todas las listas del kit)
  const l = p.listas;
  d.setAttribute('data-lista-dens', l?.densidad ?? 'normal');
  d.setAttribute('data-lista-raya', l?.rayado ? 'on' : 'off');
  d.setAttribute('data-lista-fija', l?.cabeceraFija === false ? 'off' : 'on');
  d.setAttribute('data-lista-hover', l?.resaltar === false ? 'off' : 'on');
  // Las piezas que pintan con JS (gráficas) se repintan con la paleta nueva: usePaleta del kit escucha este aviso
  window.dispatchEvent(new CustomEvent('crm:preferencias', { detail: p }));
}

export function prepintarMarco() {
  const d = document.documentElement;
  d.classList.add('crm-sin-anim');
  aplicarPreferencias();
  if (document.body && !document.querySelector('.crm-bg-flow')) {
    const f = document.createElement('div');
    f.className = 'crm-bg-flow';
    f.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<i></i><i></i><i></i><b></b><b></b>';
    f.dataset.estilo = 'flujo';
    document.body.insertBefore(f, document.body.firstChild);
    montarCorriente(leerPreferencias().corriente_fx?.estilo);
  }
  // = crm-nav.js «soltarAnimaciones»: dos cuadros después de cargar, o a los 4 s si «load» tarda
  const soltar = () => requestAnimationFrame(() => requestAnimationFrame(() => d.classList.remove('crm-sin-anim')));
  if (document.readyState === 'complete') soltar();
  else window.addEventListener('load', soltar, { once: true });
  setTimeout(() => d.classList.remove('crm-sin-anim'), 4000);
}
