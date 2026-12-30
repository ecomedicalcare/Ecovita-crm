import { Esfera, type Hilo, type Lugar } from './esfera';
import { Estela } from './estela';
import { leerTraje, type Traje } from './traje';
import { DE_ORBE, curva } from './vuelo';

/**
 * La escena de Eco (eco-1b): pone la esfera en el hueco que le deja la pantalla ([data-eco-hueco]) y la une con un hilo a
 * cada resultado que ya salió ([data-eco-hilo]). El acomodo lo hace el CSS; aquí solo se mide y se dibuja. Se detiene con
 * la pestaña oculta y, sin movimiento (el del sistema o el de Personalizar), solo pinta cuando algo cambia de sitio.
 */
export const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
/** Radio de la esfera chica cuando no se ve ninguna. */
const CHICA = 14;
/** eco-16 (Carlos, 28-dic-2026: «como un abre telón, cierre telón») · Cuánto tarda en salir de su botón al centro y en regresar. */
const SALE_MS = 950, VUELVE_MS = 640, ESPERA_MS = 120;

/** El botón de Eco: el que se acaba de tocar, el que se vea (abajo o en la cabecera) o, si no hay ninguno, el de la cuenta. */
export function botonEco(): HTMLElement | undefined {
  const a = document.activeElement, se = (x: HTMLElement) => x.offsetWidth > 0;
  if (a instanceof HTMLElement && a.matches('.eco-boton') && se(a)) return a;
  return ['.eco-flotante', '.eco-boton', '.eco-cuenta-btn'].flatMap((s) => [...document.querySelectorAll<HTMLElement>(s)]).find(se);
}
/** Desde dónde nace Eco. */
export function origenEco(b = botonEco()): Lugar {
  const r = b?.getBoundingClientRect(), orbe = b?.querySelector<HTMLElement>('.eco-orbe')?.offsetWidth;
  // Del tamaño de la suya, para que al llegar no se note el cambio
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, r: orbe ? (orbe / 2) * DE_ORBE : CHICA } : { x: innerWidth / 2, y: innerHeight / 2, r: CHICA };
}

export interface Escena { esfera: Esfera; vestir: () => void; colocar: () => void; volver: (yaCerro?: boolean) => void; quedarse: () => void; /** La esfera se va de esta pantalla a guiar un recorrido: dice dónde estaba y deja de pintarse aquí. */ soltar: () => Lugar; fin: () => void }

export function montarEscena(cv: HTMLCanvasElement, raiz: HTMLElement): Escena | null {
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const boton = botonEco(), esfera = new Esfera(ctx, sinMovimiento, leerTraje(cv)), origen = origenEco(boton), estela = new Estela();
  /** Vuelve al mismo botón de donde salió, si se ve. */
  const casa = () => origenEco(boton?.offsetWidth ? boton : undefined);
  let traje: Traje = leerTraje(cv), raf = 0, sucia = true, yendose = false, ida = false, sitio: Lugar | null = null;
  /** Mientras viaja manda la curva; al llegar, el resorte de siempre. */
  let vuelo: { de: Lugar; t0: number; dura: number } | null = null;
  const fondo = raiz.parentElement ?? raiz;
  const telon = (o: Lugar) => { fondo.style.setProperty('--eco-x', `${o.x}px`); fondo.style.setProperty('--eco-y', `${o.y}px`); };
  telon(origen);
  // eco-20 (Carlos, 30-dic-2026: «al abrirse tampoco» en el celular) · El telón empieza cuando la pantalla ya se armó: si
  // corre mientras baja y se monta, un celular se come sus primeros cuadros y Eco aparece de golpe (tokens-eco.css, eco-telon)
  let alzar = 0;
  const alzado = () => { cancelAnimationFrame(alzar); clearTimeout(tope); fondo.dataset.telon = ''; };
  const tope = setTimeout(alzado, 400);
  alzar = requestAnimationFrame(() => { alzar = requestAnimationFrame(alzado); });
  const volar = (dura: number, espera = 0) => { vuelo = esfera.quieto() ? null : { de: { x: esfera.x, y: esfera.y, r: esfera.r }, t0: performance.now() + espera, dura }; sucia = true; };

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
    const antes = sitio;
    if (h) sitio = { x: h.left + h.width / 2, y: h.top + h.height / 2, r: Math.min(190, Math.min(h.width, h.height) / 2.5) * traje.tam };
    // Si a medio vuelo cambió su sitio (tocó «Chat»), sigue desde donde va, sin saltar
    const v = vuelo, va = v ? performance.now() - v.t0 : 0;
    if (sitio && !v) esfera.ir(sitio);
    else if (sitio && antes && va > 0 && Math.hypot(sitio.x - antes.x, sitio.y - antes.y) > 8) volar(Math.max(320, v!.dura - va));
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
    if (vuelo) {
      const a = yendose ? casa() : sitio ?? vuelo.de, k = Math.max(0, Math.min(1, (t - vuelo.t0) / vuelo.dura)), l = curva(vuelo.de, a, k);
      esfera.ir(l, true);
      if (k > 0 && k < 1) estela.dejar(l, t);
      // De regreso se queda posada en su botón hasta que el telón termina de cerrarse
      if (k >= 1 && !yendose) { vuelo = null; esfera.destello(); }
    }
    estela.pintar(ctx, traje, t);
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
  volar(SALE_MS, ESPERA_MS);
  ro.observe(raiz);
  window.addEventListener('pointermove', mirar);
  raiz.addEventListener('scroll', colocar, { capture: true, passive: true });
  raf = requestAnimationFrame(paso);
  return {
    esfera, colocar,
    vestir: () => { traje = leerTraje(cv); esfera.vestir(traje); colocar(); },
    soltar: () => { ida = yendose = true; ctx.clearRect(0, 0, W, H); return { x: esfera.x, y: esfera.y, r: esfera.r }; },
    volver: (yaCerro = false) => {
      if (yendose) return;
      // Cerrada desde otra pantalla, el telón le da la misma ventaja que con la X
      fondo.style.animationDelay = yaCerro ? '0.25s' : '';
      yendose = true; esfera.flota = 0; esfera.unir(new Map()); esfera.modo = 'reposo';
      const a = casa();
      telon(a);
      volar(VUELVE_MS);
      if (!vuelo) esfera.ir(a);
    },
    quedarse: () => { if (yendose) { fondo.style.animationDelay = ''; ida = false; yendose = false; volar(VUELVE_MS); colocar(); } },
    fin: () => { cancelAnimationFrame(raf); cancelAnimationFrame(alzar); clearTimeout(tope); ro.disconnect(); window.removeEventListener('pointermove', mirar); raiz.removeEventListener('scroll', colocar, { capture: true }); },
  };
}
