import type { ApiError, LoginResponse } from '@ecovita/shared';
import { confirmacion } from './confirmacion';
import { dosPasos } from './dosPasos';
import { nuevoUuid } from './uuid';

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
/** Dirección completa de una ruta de la API (sendBeacon y otros que no pasan por `api()`). */
export const urlApi = (ruta: string) => `${BASE}${ruta}`;

export class ErrorApi extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly codigo?: string,
  ) {
    super(message);
  }
}

/**
 * El access token vive solo en memoria (nunca en localStorage): si alguien inyecta JS no puede leer
 * un token persistente. El refresh token va en una cookie httpOnly que el navegador manda solo a /api/auth.
 */
let accessToken: string | null = null;
let alExpirar: (() => void) | null = null;
let refrescando: Promise<LoginResponse | null> | null = null;

let alEntrarFns: (() => void)[] = [];

export const tokens = {
  set(t: string | null) {
    const habia = !!accessToken;
    accessToken = t;
    if (!t) confirmacion.olvidar();
    if (t && !habia) { const fns = alEntrarFns; alEntrarFns = []; fns.forEach((fn) => fn()); }
  },
  /** Una vez, apenas haya sesión (o ya, si la hay): el arranque pide los datos de la pantalla sin esperar a dibujarla. */
  alEntrar(fn: () => void) {
    if (accessToken) fn();
    else alEntrarFns.push(fn);
  },
  alExpirar(fn: () => void) {
    alExpirar = fn;
  },
  /** Hay sesión abierta (para no mandar nada a la API antes de entrar). */
  hay: () => !!accessToken,
  /** La familia de la sesión (claim «fam»): cambia en cada inicio de sesión, la comparten las pestañas de esta sesión. */
  familia(): string {
    try { return (JSON.parse(atob((accessToken ?? '').split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as { fam?: string }).fam ?? ''; } catch { return ''; }
  },
};

async function leerError(res: Response): Promise<ErrorApi> {
  const cuerpo = (await res.json().catch(() => null)) as ApiError | null;
  return new ErrorApi(res.status, cuerpo?.error ?? `Error ${res.status}`, cuerpo?.codigo);
}

/**
 * Tiempo máximo de cada petición (auditoría de carga #1, 26-nov-2026): sin él, un servidor o una red colgados dejaban la
 * pantalla «cargando» para siempre. Lecturas 30 s; lo que escribe, exporta o descarga, 120 s. Un `signal` propio se respeta.
 */
const TOPE_LEER = 30_000, TOPE_LARGO = 120_000;
function conTope(init: RequestInit, ms: number): RequestInit {
  const t = AbortSignal.timeout(ms);
  return { ...init, signal: init.signal ? (AbortSignal.any ? AbortSignal.any([init.signal, t]) : init.signal) : t };
}
/** Traduce el corte por tiempo o la falta de red a un error con mensaje claro (y el aborto propio se deja pasar). */
async function pedir(url: string, init: RequestInit, ms: number): Promise<Response> {
  try { return await fetch(url, conTope(init, ms)); }
  catch (e) {
    const n = (e as Error)?.name;
    if (n === 'TimeoutError') throw new ErrorApi(408, 'El servidor tardó demasiado en responder. Inténtalo de nuevo.', 'tiempo');
    if (n === 'AbortError') throw e;
    throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.', 'red');
  }
}

/** Auditoría etapa 1 #4: si el último refresco falló por red o por el servidor (5xx), la sesión no está vencida: se reintenta. */
let falloDeRed = false;
export const refrescoFalloPorRed = () => falloDeRed;

/** Pide un access token nuevo con la cookie del refresh. Varias llamadas a la vez comparten una sola petición. */
/** La recuperación de la sesión al abrir la app, una sola vez: la empieza arranque.ts apenas carga el código y
 *  AuthContext usa la misma respuesta (dos refresh seguidos rotarían el token dos veces). */
let inicial: Promise<LoginResponse | null> | null = null;
/** BTN-5 (res-8): las páginas públicas (reservar y mi cita) no tienen sesión: no se pide el refresh (daba 401 en consola). */
const PUBLICAS = ['/reservar', '/mi-cita', '/volante', '/honorario', '/validar', '/portal', '/tableta-ponche'];
const esPublica = () => typeof location !== 'undefined' && PUBLICAS.some((r) => location.pathname.startsWith(r));
export const refrescoInicial = () => (inicial ??= esPublica() ? Promise.resolve(null) : refrescar());

export function refrescar(): Promise<LoginResponse | null> {
  refrescando ??= fetch(`${BASE}/api/auth/refresh`, conTope({ method: 'POST', credentials: 'include' }, TOPE_LEER))
    .then(async (res) => {
      falloDeRed = res.status >= 500;
      if (!res.ok) return null;
      const datos = (await res.json()) as LoginResponse;
      dosPasos.poner(datos.usuario?.pasos?.dosPasos);
      tokens.set(datos.accessToken); // por tokens.set: así avisa a alEntrar (arranque.ts) apenas hay sesión
      return datos;
    })
    .catch(() => { falloDeRed = true; return null; })
    .finally(() => {
      refrescando = null;
    });
  return refrescando;
}

/**
 * fin-14b · Idempotencia: todo lo que escribe lleva una clave única (`Idempotency-Key`). El reintento con el token renovado
 * reusa la misma clave, y un segundo envío idéntico mientras el primero sigue en camino (doble clic) espera al primero
 * en vez de mandar otro. En la API, las rutas que asientan devuelven la misma respuesta si la clave ya se usó.
 */
const enCamino = new Map<string, Promise<unknown>>();

export function api<T>(ruta: string, init: RequestInit = {}, reintento = true): Promise<T> {
  const metodo = (init.method ?? 'GET').toUpperCase();
  if (metodo === 'GET' || init.body instanceof FormData) return llamar<T>(ruta, init, reintento);
  const headers = new Headers(init.headers);
  if (!headers.has('Idempotency-Key')) headers.set('Idempotency-Key', nuevoUuid());
  const firma = `${metodo} ${ruta} ${typeof init.body === 'string' ? init.body : ''}`;
  const ya = enCamino.get(firma);
  if (ya) return ya as Promise<T>;
  const p = llamar<T>(ruta, { ...init, headers }, reintento).finally(() => enCamino.delete(firma));
  enCamino.set(firma, p);
  return p;
}

async function llamar<T>(ruta: string, init: RequestInit, reintento: boolean): Promise<T> {
  const headers = new Headers(init.headers);
  // Un archivo (FormData) lleva su propio Content-Type con el separador: no se fuerza JSON
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  confirmacion.poner(headers);

  const res = await pedir(`${BASE}${ruta}`, { ...init, headers, credentials: 'include' }, !init.method || init.method === 'GET' ? TOPE_LEER : TOPE_LARGO);

  if (res.status === 401 && reintento && !ruta.startsWith('/api/auth/')) {
    const nueva = await refrescar();
    if (nueva) return llamar<T>(ruta, init, false); // la misma clave de idempotencia
    if (falloDeRed) throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.', 'red'); // no se cierra la sesión
    accessToken = null;
    alExpirar?.();
  }
  if (!res.ok) { const e = await leerError(res); if (await confirmacion.pedir(e)) return llamar<T>(ruta, init, reintento); throw e; }
  return (await res.json()) as T;
}

/** Descarga un archivo de la API (exportaciones) con la misma sesión que `api()` y lo guarda con su nombre. */
export async function descargarArchivo(ruta: string, nombrePorDefecto: string, reintento = true, tope = TOPE_LARGO): Promise<void> {
  const headers = new Headers();
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  confirmacion.poner(headers);
  const res = await pedir(`${BASE}${ruta}`, { headers, credentials: 'include' }, tope);
  if (res.status === 401 && reintento && (await refrescar())) return descargarArchivo(ruta, nombrePorDefecto, false, tope);
  if (!res.ok) { const e = await leerError(res); if (await confirmacion.pedir(e)) return descargarArchivo(ruta, nombrePorDefecto, reintento, tope); throw e; }
  const nombre = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? nombrePorDefecto;
  const a = document.createElement('a');
  // El tope también corre mientras baja el contenido: si se corta aquí, se dice en español
  a.href = URL.createObjectURL(await res.blob().catch(() => { throw new ErrorApi(0, 'La descarga se cortó. Revisa tu internet e inténtalo de nuevo.', 'red'); }));
  a.download = nombre;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** La respuesta sin leer, con la misma sesión que `api()`. Con `datos` va por POST. La usan apiBlob y lib/partes.ts. */
export async function apiCruda(ruta: string, datos?: unknown, { reintento = true, tope = TOPE_LARGO, signal }: { reintento?: boolean; tope?: number; signal?: AbortSignal } = {}): Promise<Response> {
  const headers = new Headers(datos === undefined ? undefined : { 'Content-Type': 'application/json' });
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await pedir(`${BASE}${ruta}`, { headers, credentials: 'include', signal, ...(datos === undefined ? {} : { method: 'POST', body: JSON.stringify(datos) }) }, tope);
  if (res.status === 401 && reintento && (await refrescar())) return apiCruda(ruta, datos, { reintento: false, tope, signal });
  if (!res.ok) throw await leerError(res);
  return res;
}
/** Un archivo de la API como Blob (imágenes que se dibujan en un PDF, el audio de Eco). */
export const apiBlob = async (ruta: string, reintento = true, datos?: unknown): Promise<Blob> => (await apiCruda(ruta, datos, { reintento })).blob();

/**
 * Sube un formulario (archivos) con progreso real (XMLHttpRequest: fetch no informa el avance de la subida), con la
 * misma sesión que `api()` y un reintento con el token renovado. `senal` lo cancela.
 */
export function subirConProgreso<T>(ruta: string, fd: FormData, alAvanzar?: (fraccion: number) => void, senal?: AbortSignal, reintento = true): Promise<T> {
  return new Promise<T>((ok, mal) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${BASE}${ruta}`);
    x.withCredentials = true;
    if (accessToken) x.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    x.upload.onprogress = (e) => { if (e.lengthComputable) alAvanzar?.(e.loaded / e.total); };
    x.onerror = () => mal(new ErrorApi(0, 'Se cortó la conexión al subir el archivo.'));
    x.onabort = () => mal(new ErrorApi(0, 'Subida cancelada.', 'cancelada'));
    x.onload = () => {
      if (x.status === 401 && reintento) { void refrescar().then((n) => (n ? subirConProgreso<T>(ruta, fd, alAvanzar, senal, false).then(ok, mal) : mal(new ErrorApi(401, 'La sesión terminó.')))); return; }
      let cuerpo: unknown = null;
      try { cuerpo = JSON.parse(x.responseText); } catch { /* sin JSON */ }
      if (x.status >= 200 && x.status < 300) ok(cuerpo as T);
      else mal(new ErrorApi(x.status, (cuerpo as ApiError | null)?.error ?? `Error ${x.status}`, (cuerpo as ApiError | null)?.codigo));
    };
    senal?.addEventListener('abort', () => x.abort(), { once: true });
    x.send(fd);
  });
}
