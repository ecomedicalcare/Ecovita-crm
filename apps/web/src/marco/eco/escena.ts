import { Esfera, type Hilo, type Lugar } from './esfera';
import { leerTraje, type Traje } from './traje';

/**
 * La escena de Eco (eco-1b): pone la esfera en el hueco que le deja la pantalla ([data-eco-hueco]) y la une con un hilo a
 * cada resultado que ya salió ([data-eco-hilo]). El acomodo lo hace el CSS; aquí solo se mide y se dibuja. Se detiene con
 * la pestaña oculta y, sin movimiento (el del sistema o el de Personalizar), solo pinta cuando algo cambia de sitio.
 */
export const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
/** Radio de la esfera chica de la cabecera, de donde nace y a donde vuelve. */
const CHICA = 14;

/** El botón de Eco: el que se acaba de tocar, el que se vea (abajo o en la cabecera) o, si no hay ninguno, el de la cuenta. */
export function botonEco(): HTMLElement | undefined {
  const a = document.activeElement, se = (x: HTMLElement) => x.offsetWidth > 0;
  if (a instanceof HTMLElement && a.matches('.eco-boton') && se(a)) return a;
  return ['.eco-flotante', '.eco-boton', '.eco-cuenta-btn'].flatMap((s) => [...document.querySelectorAll<HTMLElement>(s)]).find(se);
}
/** Desde dónde nace Eco. */
export function origenEco(): Lugar {
  const r = botonEco()?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, r: CHICA } : { x: innerWidth / 2, y: innerHeight / 2, r: CHICA };
}

export interface Escena { esfera: Esfera; vestir: () => void; colocar: () => void; volver: () => void; quedarse: () => void; /** La esfera se va de esta pantalla a guiar un recorrido: dice dónde estaba y deja de pintarse aquí. */ soltar: () => Lugar; fin: () => void }

export function montarEscena(cv: HTMLCanvasElement, raiz: HTMLElement): Escena | null {
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const esfera = new Esfera(ctx, sinMovimiento, leerTraje(cv)), origen = origenEco();
  let traje: Traje = leerTraje(cv), raf = 0, sucia = true, yendose = false, ida = false;
  const fondo = raiz.parentElement ?? raiz;
  fondo.style.setProperty('--eco-x', `${origen.x}px`);
  fondo.style.setProperty('--eco-y', `${origen.y}px`);

  let W = 0, H = 0;
  const medir = () => {
    // El ancho que se ve: el carril de la barra de scroll queda fuera
    W = raiz.clientWidth; H = raiz.clientHeight;
    // Una pantalla enorme no necesita el doble de puntos: se ve igual y cuesta la mitad
    const d = W * H > 2_400_000 ? 1 : Math.min(2, devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  };
  const colocar = () => {
    sucia = true;
    if (yendose) return;
    const h = raiz.querySelector('[data-eco-hueco]')?.getBoundingClientRect();
    if (h) esfera.ir({ x: h.left + h.width / 2, y: h.top + h.height / 2, r: Math.min(190, Math.min(h.width, h.height) / 2.5) * traje.tam });
    esfera.flota = h ? Math.min(7, Math.min(h.width, h.height) * 0.03) : 0;
    const hilos = new Map<string, Hilo>(), ancha = matchMedia('(min-width: 48rem)').matches, caja = raiz.querySelector('[data-eco-ventana]')?.getBoundingClientRect();
    raiz.querySelectorAll<HTMLElement>('[data-eco-hilo]').forEach((el) => {
      const r = el.getBoundingClientRect(), izq = el.dataset.ecoHilo === 'izq', y = r.top + 28;
      // Lo que se fue al deslizar la lista no lleva hilo
      if (!caja || y < caja.top || y > caja.bottom) return;
      hilos.set(el.dataset.clave ?? '', ancha ? { x: izq ? r.right + 4 : r.left - 4, y, borde: false } : { x: izq ? r.left + 2 : r.right - 2, y, borde: true });
    });
    esfera.unir(hilos);
  };
  const paso = (t: number) => {
    raf = requestAnimationFrame(paso);
    const quieta = esfera.quieto();
    if (ida) return;
    if (document.hidden || (quieta && !sucia)) return;
    sucia = false;
    ctx.clearRect(0, 0, W, H);
    esfera.cuadro(t);
  };
  const mirar = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    esfera.mx = Math.max(-1, Math.min(1, ((e.clientX - esfera.x) / innerWidth) * 2));
    esfera.my = Math.max(-1, Math.min(1, ((e.clientY - esfera.y) / innerHeight) * 2));
  };
  const ajustar = () => { medir(); colocar(); };
  const ro = new ResizeObserver(ajustar);

  medir();
  esfera.ir(origen, true);
  ro.observe(raiz);
  window.addEventListener('pointermove', mirar);
  raiz.addEventListener('scroll', colocar, { capture: true, passive: true });
  raf = requestAnimationFrame(paso);
  return {
    esfera, colocar,
    vestir: () => { traje = leerTraje(cv); esfera.vestir(traje); colocar(); },
    soltar: () => { ida = yendose = true; ctx.clearRect(0, 0, W, H); return { x: esfera.x, y: esfera.y, r: esfera.r }; },
    volver: () => { yendose = true; esfera.flota = 0; esfera.unir(new Map()); esfera.modo = 'reposo'; esfera.ir(origenEco()); sucia = true; },
    quedarse: () => { if (yendose) { ida = false; yendose = false; colocar(); } },
    fin: () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pointermove', mirar); raiz.removeEventListener('scroll', colocar, { capture: true }); },
  };
}
