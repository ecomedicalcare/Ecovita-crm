/**
 * Telón de marca (pedido de Carlos): la «E» de Ecognia une el login con el sistema.
 *   · Al abrir la app: el telón ya viene pintado desde index.html (sin pantallazos) con la E al centro.
 *   · Al entrar: la E sale del logo del login, se muestra un instante al centro, vuela al logo del menú lateral y
 *     desde ahí se abre un círculo que descubre el sistema.
 *   · Al salir: el círculo se cierra sobre el logo del menú, la E va al centro y de ahí al logo del login.
 * El elemento #eco-telon y su CSS mínimo viven en index.html (se ven antes de que cargue nada). Aquí solo se mueve.
 * Con «reducir movimiento» o «Movimiento» apagado todo se resuelve con un fundido corto.
 */
const LADO = 72; // tamaño de la E en el telón (px), igual que en index.html
const MIN_VISIBLE = 220; // lo mínimo que la E se queda al centro para que se alcance a ver
/**
 * Apertura más corta (Carlos, 28-dic-2026: «el tiempo de recarga hay que optimizarlo más»). Al recargar, la pantalla
 * ya estaba lista ~1,2 s antes de que el telón terminara de abrirse. Mismo vuelo de la E y mismo círculo, más cortos,
 * y el círculo empieza cuando la E va llegando al logo (antes esperaba a que terminara): de ~1,4 s a ~0,8 s.
 */
const VUELO_MS = 360, CIRCULO_MS = 440, SOLAPE_MS = 120;
let desde = performance.now();
let seguro = 0;

const telon = () => document.getElementById('eco-telon');
const letra = () => telon()?.querySelector<HTMLElement>('.eco-telon__e') ?? null;
const nombre = () => telon()?.querySelector<HTMLElement>('.eco-telon__nombre') ?? null;
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
export const telonActivo = () => !!telon()?.classList.contains('is-on');
/** Se avisa al terminar de abrirse el telón (el punto de Ecognia y el pulso de entrada esperan a este momento). */
export const EVENTO_TELON = 'eco:telon-abierto';
const avisar = () => { abriendo = false; window.dispatchEvent(new Event(EVENTO_TELON)); };
/**
 * Se avisa cuando el telón EMPIEZA a abrirse (el círculo arranca o empieza el fundido): el Dashboard se arma pieza por
 * pieza mientras el círculo crece, para que la E, el círculo y la entrada sean un solo movimiento (Carlos, 30-dic-2026).
 */
export const EVENTO_TELON_ABRE = 'eco:telon-abre';
let abriendo = false;
/** true desde que el telón empezó a abrirse hasta que terminó (lo de abajo ya se está descubriendo). */
export const telonAbriendo = () => abriendo;
const avisarAbre = () => { abriendo = true; window.dispatchEvent(new Event(EVENTO_TELON_ABRE)); };

interface Destino {
  /** Desplazamiento de la E desde el centro del telón y su escala para calzar con el logo. */
  dx: number;
  dy: number;
  s: number;
  /** Centro del círculo (el centro de la E ya colocada). */
  cx: number;
  cy: number;
}

/** Primer elemento visible que cumple el selector → dónde debe quedar la E (pegada a la izquierda del logo, a su alto). */
function medir(selector: string): Destino | null {
  const e = letra();
  if (!e) return null;
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.right <= 0 || r.left >= innerWidth || r.bottom <= 0 || r.top >= innerHeight) continue;
    if (getComputedStyle(el).visibility === 'hidden') continue;
    const s = r.height / LADO;
    const cx = r.left + (LADO * s) / 2;
    const cy = r.top + r.height / 2;
    const base = centro();
    return { dx: cx - base.x, dy: cy - base.y, s, cx, cy };
  }
  return null;
}
/** Centro de la E en reposo (lo fija el CSS: 50 % / 44 %). */
const centro = () => ({ x: innerWidth / 2, y: innerHeight * 0.44 });

async function esperar(selector: string, ms: number): Promise<Destino | null> {
  const fin = performance.now() + ms;
  for (;;) {
    const d = medir(selector);
    if (d || performance.now() > fin) return d;
    await new Promise((r) => requestAnimationFrame(r));
  }
}
/** Ancho de la barra de desplazamiento clásica (0 si el sistema usa barras superpuestas, como en el celular). */
let barra = -1;
function anchoBarra() {
  if (barra >= 0) return barra;
  const d = document.createElement('div');
  d.style.cssText = 'position:absolute;top:-999px;width:100px;height:100px;overflow:scroll';
  document.body.appendChild(d);
  barra = d.offsetWidth - d.clientWidth;
  d.remove();
  return barra;
}
/** Con el telón puesto no hay barra: si la página la va a necesitar, se reserva su ancho para que nada salte al quitarlo. */
function reservarBarra() {
  const h = document.documentElement;
  h.style.setProperty('--eco-sbw', `${h.scrollHeight > innerHeight + 1 ? anchoBarra() : 0}px`);
}
const pausa = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const mover = (el: HTMLElement | null, cuadros: Keyframe[], ms: number, easing = 'cubic-bezier(.65, 0, .2, 1)') =>
  el ? el.animate(cuadros, { duration: ms, easing, fill: 'forwards' }).finished.catch(() => undefined) : Promise.resolve(undefined);
const tr = (d: Destino | null) => (d ? `translate(${d.dx}px, ${d.dy}px) scale(${d.s})` : 'none');

/** Círculo transparente en el telón: radio r alrededor de (cx, cy). */
function agujero(d: Destino, r: number) {
  const t = telon();
  if (!t) return;
  const m = `radial-gradient(circle at ${d.cx}px ${d.cy}px, transparent ${Math.max(0, r)}px, #000 ${Math.max(0, r) + 1.5}px)`;
  t.style.setProperty('-webkit-mask-image', m);
  t.style.setProperty('mask-image', m);
}
const radioTotal = (d: Destino) => Math.hypot(Math.max(d.cx, innerWidth - d.cx), Math.max(d.cy, innerHeight - d.cy)) + 8;
function animarRadio(d: Destino, de: number, a: number, ms: number): Promise<void> {
  return new Promise((ok) => {
    const t0 = performance.now();
    const paso = (ts: number) => {
      const k = Math.min(1, (ts - t0) / ms);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // entra y sale suave
      agujero(d, de + (a - de) * e);
      if (k < 1) requestAnimationFrame(paso);
      else ok();
    };
    requestAnimationFrame(paso);
  });
}

function limpiar() {
  const t = telon();
  if (!t) return;
  for (const el of [t, letra(), nombre()]) el?.getAnimations().forEach((a) => a.cancel());
  t.style.removeProperty('-webkit-mask-image');
  t.style.removeProperty('mask-image');
}
function apagar() {
  window.clearTimeout(seguro);
  telon()?.classList.remove('is-on');
  limpiar();
}
function encender() {
  limpiar();
  reservarBarra();
  telon()?.classList.add('is-on');
  desde = performance.now();
  // Nunca se queda puesto: si algo falla, se retira solo
  window.clearTimeout(seguro);
  seguro = window.setTimeout(() => void fundir(), 7000);
}
async function fundir() {
  const t = telon();
  if (!t || !telonActivo()) return;
  await mover(t, [{ opacity: 1 }, { opacity: 0 }], 240, 'ease');
  apagar();
}

/**
 * Descubre lo que hay debajo: la E vuela al logo que cumple `selector` y el telón se abre en círculo desde ahí.
 * Si el telón no está puesto no hace nada; si el logo no está a la vista (celular), se retira con un fundido.
 */
export async function telonAbrir(selector: string) {
  if (!telonActivo()) return;
  const falta = MIN_VISIBLE - (performance.now() - desde);
  if (falta > 0) await pausa(falta);
  const d = quieto() ? null : await esperar(selector, 350);
  reservarBarra();
  if (!d) { avisarAbre(); await fundir(); avisar(); return; }
  void mover(nombre(), [{ opacity: 1 }, { opacity: 0 }], 180, 'ease');
  const vuelo = mover(letra(), [{ transform: 'none' }, { transform: tr(d) }], VUELO_MS);
  await pausa(VUELO_MS - SOLAPE_MS);
  avisarAbre();
  const circulo = animarRadio(d, (LADO * d.s) / 2, radioTotal(d), CIRCULO_MS);
  await vuelo;
  void mover(letra(), [{ opacity: 1 }, { opacity: 0 }], 220, 'ease');
  await circulo;
  apagar();
  avisar();
}

/**
 * Cubre la pantalla: la E sale del logo que cumple `selector` y queda al centro. Con `circulo` el telón se cierra
 * alrededor del logo (salida del sistema); sin él aparece con un fundido (entrada desde el login).
 */
export async function telonCerrar(selector: string, circulo = false) {
  const t = telon();
  if (!t) return;
  const d = quieto() ? null : medir(selector);
  encender();
  if (!d) {
    await mover(t, [{ opacity: 0 }, { opacity: 1 }], 220, 'ease');
    desde = performance.now();
    return;
  }
  void mover(nombre(), [{ opacity: 0 }, { opacity: 0 }], 1);
  void mover(letra(), [{ transform: tr(d) }, { transform: tr(d) }], 1);
  if (circulo) await animarRadio(d, radioTotal(d), 0, 460);
  else await mover(t, [{ opacity: 0 }, { opacity: 1 }], 240, 'ease');
  t.style.removeProperty('-webkit-mask-image');
  t.style.removeProperty('mask-image');
  await mover(letra(), [{ transform: tr(d) }, { transform: 'none' }], 420);
  void mover(nombre(), [{ opacity: 0 }, { opacity: 1 }], 220, 'ease');
  desde = performance.now();
}
