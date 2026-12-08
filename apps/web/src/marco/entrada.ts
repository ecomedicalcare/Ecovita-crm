import { EVENTO_PULSO } from './corriente-neuronal';

/**
 * Pulso neuronal al entrar al sistema (Carlos, 8-dic-2026; docs/plan-identidad-ecognia.md §5): cuando el telón se abre
 * y el punto de Ecognia llega a la «i», una corriente sutil recorre el CRM:
 *   · en el fondo, la red neuronal enciende sus nodos con una onda que sale del punto (corriente-neuronal.ts);
 *   · en el menú lateral baja una línea de luz y cada ícono destella al pasar;
 *   · los bordes de las tarjetas y del botón principal brillan un instante cuando la onda los alcanza.
 * Con el menú colapsado no hay palabra: destella el punto de la «E» y el pulso sale de ahí. Solo al entrar (con el telón),
 * nunca al pasar de un módulo a otro. Con «reducir movimiento» o «Movimiento» apagado no se hace nada.
 */
export const EVENTO_LUZ = 'eco:luz';
const VEL_OLA = 1.05; // px por milisegundo, igual que la onda del fondo
const NERVIO_MS = 950;
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight; };
const variable = (el: Element, k: string, d: string) => getComputedStyle(el).getPropertyValue(k).trim() || d;

/** Lanza la corriente desde el punto (x, y) de la pantalla. */
export function pulsoEntrada(o: { x: number; y: number }) {
  if (quieto()) return;
  window.dispatchEvent(new CustomEvent(EVENTO_PULSO, { detail: o }));
  nervio(o.y);
  destellos(o);
}

/** Línea de luz que baja por la columna de íconos del menú; cada ícono destella cuando la luz pasa por él. */
function nervio(desde: number) {
  const sb = document.querySelector<HTMLElement>('.crm-sidebar');
  if (!sb || !visible(sb)) return;
  const iconos = [...sb.querySelectorAll<SVGElement>('.icon')].filter(visible);
  const primero = iconos[0]?.getBoundingClientRect();
  if (!primero) return;
  const caja = sb.getBoundingClientRect(), acc = variable(sb, '--sb-acc', variable(document.documentElement, '--eco-acc', '#0d9488'));
  const inicio = Math.max(desde, caja.top), largo = caja.bottom - inicio;
  const luz = document.createElement('i');
  luz.setAttribute('aria-hidden', 'true');
  Object.assign(luz.style, { position: 'fixed', left: `${primero.left + primero.width / 2 - 1}px`, top: `${inicio}px`, width: '2px', height: '120px', borderRadius: '2px',
    pointerEvents: 'none', zIndex: '2147482000', background: `linear-gradient(to bottom, transparent, ${acc})`, boxShadow: `0 0 8px ${acc}`, opacity: '0' });
  document.body.appendChild(luz);
  luz.animate([{ transform: 'translateY(-120px)', opacity: 0 }, { opacity: .9, offset: .15 }, { transform: `translateY(${largo}px)`, opacity: 0 }],
    { duration: NERVIO_MS, easing: 'cubic-bezier(.4, 0, .2, 1)' }).finished.catch(() => undefined).finally(() => luz.remove());
  const brillo = variable(document.documentElement, '--eco-glow', 'rgba(13,148,136,.45)');
  for (const ic of iconos) {
    const y = ic.getBoundingClientRect().top - inicio;
    ic.animate([{ filter: 'none', transform: 'none' }, { filter: `drop-shadow(0 0 4px ${acc}) drop-shadow(0 0 10px ${brillo})`, color: acc, transform: 'scale(1.18)', offset: .35 }, { filter: 'none', transform: 'none' }],
      { duration: 520, delay: Math.max(0, (y / largo) * NERVIO_MS), easing: 'ease-out' });
  }
}

/** Los bordes de las tarjetas y del botón principal brillan cuando la onda los alcanza (máximo 40 piezas a la vista). */
function destellos(o: { x: number; y: number }) {
  const brillo = variable(document.documentElement, '--eco-glow', 'rgba(13,148,136,.45)');
  const piezas = [...document.querySelectorAll<HTMLElement>('main :is(.ck-card, .ck-pulse, .ck-kpic, .ck-lista, .ck-tablecard, .ck-btn--primary)')].filter(visible).slice(0, 40);
  for (const el of piezas) {
    const r = el.getBoundingClientRect(), dx = Math.max(r.left - o.x, 0, o.x - r.right), dy = Math.max(r.top - o.y, 0, o.y - r.bottom);
    const base = getComputedStyle(el).boxShadow, previa = base && base !== 'none' ? `${base}, ` : '';
    el.animate([{ boxShadow: base }, { boxShadow: `${previa}0 0 0 1px ${brillo}, 0 0 22px -6px ${brillo}`, offset: .3 }, { boxShadow: base }],
      { duration: 900, delay: Math.hypot(dx, dy) / VEL_OLA, easing: 'ease-out' });
  }
}

/** Destello en un punto de la pantalla (el punto de la «E» con el menú colapsado). */
function destello(o: { x: number; y: number }): Promise<void> {
  const d = document.createElement('i'), c = variable(document.documentElement, '--eco-glow', 'rgba(13,148,136,.45)');
  d.setAttribute('aria-hidden', 'true');
  Object.assign(d.style, { position: 'fixed', left: `${o.x - 9}px`, top: `${o.y - 9}px`, width: '18px', height: '18px', borderRadius: '50%', pointerEvents: 'none',
    background: `radial-gradient(circle, ${c}, transparent 70%)`, opacity: '0', zIndex: '2147482000' });
  document.body.appendChild(d);
  return d.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(2)', offset: .35 }, { opacity: 0, transform: 'scale(3.2)' }],
    { duration: 620, easing: 'ease-out' }).finished.then(() => undefined, () => undefined).finally(() => d.remove());
}

/** Punto de la «E» en el logo colapsado de Ecognia (letra-ecognia.svg, viewBox 64: el punto está en 58,2 · 10). */
function puntoColapsado(): { x: number; y: number } | null {
  const img = [...document.querySelectorAll<HTMLImageElement>('.crm-logo-box--collapsed img')].find(visible);
  if (!img) return null;
  const r = img.getBoundingClientRect(), lado = Math.min(r.width, r.height);
  return img.src.includes('/marca/') ? { x: r.left + (r.width - lado) / 2 + lado * (58.2 / 64), y: r.top + (r.height - lado) / 2 + lado * (10 / 64) }
    : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * Lo llama el marco cuando el telón terminó de abrirse. Con el menú abierto y la marca Ecognia, espera a que el punto
 * llegue a la «i» (PuntoLuz avisa con «eco:luz»); con el menú colapsado o el logo propio de la empresa, destella el logo.
 */
export function entradaCrm() {
  if (quieto()) return;
  const sb = document.querySelector('.crm-sidebar'), colapsado = !!sb?.classList.contains('collapsed');
  const luz = [...document.querySelectorAll('.crm-sidebar .eco-luz')].find(visible);
  if (!colapsado && luz) {
    let hecho = false;
    const al = (e: Event) => { if (hecho) return; hecho = true; pulsoEntrada((e as CustomEvent<{ x: number; y: number }>).detail); };
    window.addEventListener(EVENTO_LUZ, al, { once: true });
    window.setTimeout(() => { window.removeEventListener(EVENTO_LUZ, al); if (!hecho) { hecho = true; const r = luz.getBoundingClientRect(); pulsoEntrada({ x: r.right, y: r.top }); } }, 2600);
    return;
  }
  const logo = [...document.querySelectorAll('.crm-sidebar-logo')].find(visible);
  const o = colapsado ? puntoColapsado() : null;
  const r = logo?.getBoundingClientRect();
  const desde = o ?? (r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: 0 });
  void destello(desde);
  window.setTimeout(() => pulsoEntrada(desde), 220);
}
