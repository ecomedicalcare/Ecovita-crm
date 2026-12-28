import { Esfera, type Lugar, type ModoEsfera } from './esfera';
import { origenEco, sinMovimiento } from './escena';
import { curva, juntoA, type Caja } from './vuelo';
import { leerTraje, type Traje } from './traje';

/**
 * eco-15 (Carlos, 27-dic-2026: «que el icono se desplace de su centro hasta la primera ventana emergente») · Durante un recorrido hay
 * una sola esfera y anda suelta: sale de donde estaba, vuela a la ventana del recorrido ([data-eco-ancla]), va a cada parte
 * que se ilumina (.eco-foco) y al terminar regresa a su botón. Va en su propio lienzo, por encima de todo y sin estorbar los
 * toques. Sin movimiento no vuela: se queda en la ventana.
 */
interface Destino { clave: string; lugar: Lugar }
interface Punto { x: number; y: number; r: number; t: number }
const VISITA_MS = 1300, ESTELA_MS = 260, DESTELLO_MS = 2600;

let viaje: { fin: () => void; volver: () => void; vuelve: () => boolean; esfera: Esfera } | null = null;
const cajaDe = (e: Element | null): Caja | null => { const r = e?.getBoundingClientRect(); return r && r.width > 1 && r.height > 1 ? r : null; };

/** Sale de `desde` (o de su botón). Si ya anda fuera y nadie dice de dónde, sigue donde va. */
export function despegar(desde?: Lugar | null) {
  if (viaje && !desde && !viaje.vuelve()) return;
  viaje?.fin();
  viaje = armar(desde ?? origenEco());
}
export const ponerModo = (m: ModoEsfera) => { if (viaje) viaje.esfera.modo = m; };
/** Regresa a su botón y se quita; `ya`, sin volar (Eco se volvió a abrir y la esfera grande toma su lugar). */
export function aterrizar(ya = false) { if (ya || sinMovimiento()) viaje?.fin(); else viaje?.volver(); }

function armar(origen: Lugar) {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  if (!ctx) return null;
  cv.className = 'eco-viajera pointer-events-none fixed inset-0 size-full print:hidden';
  cv.dataset.ecoViajera = '';
  cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv);
  document.documentElement.dataset.ecoFuera = '';
  const traje: Traje = leerTraje(cv), esfera = new Esfera(ctx, sinMovimiento, traje), quieto = () => esfera.quieto();
  let W = 0, H = 0, raf = 0, sucio = true, a: Destino = { clave: 'origen', lugar: origen }, de: Lugar = origen, t0 = 0, dura = 0, llego = true, casa = false, brillo = 0, foco: Element | null = null, focoEn = 0, estela: Punto[] = [];
  let ultima: Punto = { ...origen, t: 0 };
  esfera.modo = 'piensa';
  esfera.ir(origen, true);

  const medir = () => {
    W = document.documentElement.clientWidth; H = innerHeight;
    const d = W * H > 2_400_000 ? 1 : Math.min(2, devicePixelRatio || 1);
    cv.width = W * d; cv.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    sucio = true;
  };
  const destino = (t: number): Destino => {
    if (casa) return { clave: 'casa', lugar: origenEco() };
    const hueco = [...document.querySelectorAll('[data-eco-ancla]')].find(cajaDe), ancla = cajaDe(hueco ?? null), panel = cajaDe(document.querySelector('[data-eco-panel]'));
    const f = quieto() ? null : document.querySelector('.eco-foco'), c = cajaDe(f);
    if (f !== foco) { foco = f; focoEn = t; }
    // Con el panel al lado se queda con lo que explica; en el celular lo toca y vuelve a la tarjeta, para no taparlo
    if (c && (panel || t - focoEn < VISITA_MS)) return { clave: `parte${focoEn}`, lugar: juntoA(c, { ancho: panel?.left ?? W, alto: H }, origenEco()) };
    // Si la tarjeta se desliza, se queda en su orilla: no se sale con el encabezado
    if (ancla) return { clave: 'ventana', lugar: { x: ancla.left + ancla.width / 2, y: Math.max(ancla.top + ancla.height / 2, hueco!.closest('.eco-noche')?.getBoundingClientRect().top ?? 0), r: Math.min(16, ancla.width * 0.4) } };
    // La pantalla del módulo todavía se está abriendo: espera en el centro, ya más chica
    return { clave: 'espera', lugar: { x: W / 2, y: H / 2, r: Math.min(44, H * 0.09) } };
  };
  const cuadro = (t: number) => {
    raf = requestAnimationFrame(cuadro);
    const d = destino(t), va = quieto();
    if (d.clave !== a.clave) { de = { x: ultima.x, y: ultima.y, r: ultima.r }; t0 = t; dura = va ? 0 : Math.max(420, Math.min(820, 420 + Math.hypot(d.lugar.x - de.x, d.lugar.y - de.y) * 0.35)); llego = false; }
    const movio = Math.abs(d.lugar.x - a.lugar.x) + Math.abs(d.lugar.y - a.lugar.y) > 0.5;
    a = d;
    const k = dura ? Math.min(1, (t - t0) / dura) : 1;
    if (va && llego && !movio && !sucio) return;
    const p = curva(de, d.lugar, k), amp = va || k < 1 ? 0 : Math.min(3.5, d.lugar.r * 0.16) * Math.min(1, (t - t0 - dura) / 600) * Math.min(1.4, traje.mov), s = t / 1000;
    const lugar = { x: p.x + Math.sin(s * 0.9) * amp * 0.6, y: p.y + Math.sin(s * 1.5) * amp, r: p.r };
    limpiar(t, lugar, movio || sucio);
    sucio = false;
    if (k >= 1 && !llego) {
      llego = true;
      if (casa) return fin();
      if (d.clave !== 'espera') { esfera.destello(); brillo = t; }
    }
    if (!va && k < 1) estela.push({ ...lugar, t });
    pintarEstela(t);
    pintarCuerpo(lugar);
    esfera.ir(lugar, true);
    esfera.cuadro(t);
    ultima = { ...lugar, t };
  };
  /** En reposo borra solo su alrededor: el lienzo mide toda la pantalla. */
  const limpiar = (t: number, l: Lugar, todo: boolean) => {
    if (todo || !llego || t - brillo < DESTELLO_MS || t - t0 < dura + 400) return ctx.clearRect(0, 0, W, H);
    const m = l.r * 4 + 12;
    ctx.clearRect(l.x - m, l.y - m, m * 2, m * 2);
  };
  const tinta = (c: readonly number[], alfa: number) => `rgba(${c.map(Math.round).join(',')},${Math.max(0, Math.min(1, alfa)).toFixed(3)})`;
  const pintarEstela = (t: number) => {
    estela = estela.filter((p) => t - p.t < ESTELA_MS);
    for (const p of estela) {
      const v = 1 - (t - p.t) / ESTELA_MS, r = p.r * (0.25 + v * 0.55), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, tinta(traje.luz, v * 0.3)); g.addColorStop(1, tinta(traje.luz2, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    }
  };
  /** Chica va sobre la página, que puede ser blanca: lleva cuerpo, como la de su botón. */
  const pintarCuerpo = ({ x, y, r }: Lugar) => {
    const alfa = Math.max(0, Math.min(1, (90 - r) / 40));
    if (!alfa) return;
    const g = ctx.createRadialGradient(x - r * 0.28, y - r * 0.4, r * 0.1, x, y, r * 0.95);
    g.addColorStop(0, tinta(traje.luz, alfa)); g.addColorStop(0.55, tinta(traje.hondo, alfa)); g.addColorStop(1, tinta(traje.hondo2, alfa));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 0.95, 0, 7); ctx.fill();
  };
  const este = {
    esfera,
    volver: () => { casa = true; esfera.modo = 'reposo'; },
    vuelve: () => casa,
    fin: () => {
      cancelAnimationFrame(raf); removeEventListener('resize', medir); cv.remove();
      if (viaje === este) { viaje = null; delete document.documentElement.dataset.ecoFuera; }
    },
  };
  const fin = () => este.fin();
  addEventListener('resize', medir);
  medir();
  raf = requestAnimationFrame(cuadro);
  return este;
}
