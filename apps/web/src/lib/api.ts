import type { ApiError, LoginResponse } from '@ecovita/shared';

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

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

export const tokens = {
  set(t: string | null) {
    accessToken = t;
  },
  alExpirar(fn: () => void) {
    alExpirar = fn;
  },
};

async function leerError(res: Response): Promise<ErrorApi> {
  const cuerpo = (await res.json().catch(() => null)) as ApiError | null;
  return new ErrorApi(res.status, cuerpo?.error ?? `Error ${res.status}`, cuerpo?.codigo);
}

/** Pide un access token nuevo con la cookie del refresh. Varias llamadas a la vez comparten una sola petición. */
export function refrescar(): Promise<LoginResponse | null> {
  refrescando ??= fetch(`${BASE}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      if (!res.ok) return null;
      const datos = (await res.json()) as LoginResponse;
      accessToken = datos.accessToken;
      return datos;
    })
    .catch(() => null)
    .finally(() => {
      refrescando = null;
    });
  return refrescando;
}

export async function api<T>(ruta: string, init: RequestInit = {}, reintento = true): Promise<T> {
  const headers = new Headers(init.headers);
  // Un archivo (FormData) lleva su propio Content-Type con el separador: no se fuerza JSON
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  const res = await fetch(`${BASE}${ruta}`, { ...init, headers, credentials: 'include' });

  if (res.status === 401 && reintento && !ruta.startsWith('/api/auth/')) {
    const nueva = await refrescar();
    if (nueva) return api<T>(ruta, init, false);
    accessToken = null;
    alExpirar?.();
  }
  if (!res.ok) throw await leerError(res);
  return (await res.json()) as T;
}

/** Descarga un archivo de la API (exportaciones) con la misma sesión que `api()` y lo guarda con su nombre. */
export async function descargarArchivo(ruta: string, nombrePorDefecto: string, reintento = true): Promise<void> {
  const headers = new Headers();
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(`${BASE}${ruta}`, { headers, credentials: 'include' });
  if (res.status === 401 && reintento && (await refrescar())) return descargarArchivo(ruta, nombrePorDefecto, false);
  if (!res.ok) throw await leerError(res);
  const nombre = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? nombrePorDefecto;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = nombre;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Un archivo de la API como Blob (imágenes que se dibujan en un PDF), con la misma sesión que `api()`. */
export async function apiBlob(ruta: string, reintento = true): Promise<Blob> {
  const headers = new Headers();
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(`${BASE}${ruta}`, { headers, credentials: 'include' });
  if (res.status === 401 && reintento && (await refrescar())) return apiBlob(ruta, false);
  if (!res.ok) throw await leerError(res);
  return res.blob();
}
