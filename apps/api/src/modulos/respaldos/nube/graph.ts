import { open, type FileHandle } from 'node:fs/promises';
import { setTimeout as esperar } from 'node:timers/promises';
import { env } from '@/lib/env';
import { QuickXor } from './huella';

/**
 * Lo justo de Microsoft Graph para la copia en OneDrive (res-2): subir, listar y borrar dentro de la carpeta propia de
 * Ecognia (`approot`). Reintenta lo pasajero (red, 429, 5xx) respetando `Retry-After` y comprueba la huella de lo subido.
 */
export class ErrorNube extends Error {
  constructor(readonly codigo: string, mensaje: string, readonly estado = 0) { super(mensaje); }
}
export interface Item { id: string; name: string; size: number; file?: { hashes?: { quickXorHash?: string } } }
/** Da un permiso vigente; con `nuevo`, pide otro aunque el guardado no haya vencido. */
export type DarPermiso = (nuevo?: boolean) => Promise<string>;

const CHICO = 4 * 1024 * 1024;
/** Múltiplo de 320 KiB, como exige Graph. */
const TROZO = 32 * 327_680;
const INTENTOS = 5;
const RAIZ = '/me/drive/special/approot';

const pausa = async (n: number, r?: Response) => {
  const s = Number(r?.headers.get('retry-after'));
  // Insistir antes de lo que pide Microsoft alarga el bloqueo: si es mucho, se deja para la próxima hora
  if (s > 120) throw new ErrorNube('espera', 'OneDrive pidió esperar. La copia sigue en la próxima hora.', r?.status);
  await esperar(s > 0 ? s * 1000 : 2 ** n * 1000);
};

function traducir(estado: number, codigo: string): ErrorNube {
  if (estado === 507 || /quota|insufficientstorage/i.test(codigo)) return new ErrorNube('lleno', 'No queda espacio en OneDrive.', estado);
  if (estado === 403 || estado === 401) return new ErrorNube(codigo, `OneDrive no dio permiso (${codigo}).`, estado);
  return new ErrorNube(codigo, `OneDrive respondió con un error (${codigo}).`, estado);
}

/** Una petición con reintentos. `sinPermiso`: la dirección de subida ya lo lleva y Graph pide no mandarlo. */
async function pedir(url: string, init: RequestInit, permiso: DarPermiso | null, pasan: number[] = []): Promise<Response> {
  let renovado = false;
  for (let n = 1; ; n++) {
    const headers = new Headers(init.headers);
    if (permiso) headers.set('Authorization', `Bearer ${await permiso()}`);
    const r = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(180_000) }).catch(() => null);
    if (r && (r.ok || pasan.includes(r.status))) return r;
    if (r?.status === 401 && permiso && !renovado) {
      renovado = true;
      await permiso(true);
      continue;
    }
    if ((!r || r.status === 429 || (r.status >= 500 && r.status !== 507)) && n < INTENTOS) {
      await r?.body?.cancel();
      await pausa(n, r ?? undefined);
      continue;
    }
    if (!r) throw new ErrorNube('sin_conexion', 'No hubo conexión con OneDrive.');
    const j = (await r.json().catch(() => null)) as { error?: { code?: string } } | null;
    throw traducir(r.status, String(j?.error?.code ?? r.status).replace(/[^\w.-]/g, '').slice(0, 60));
  }
}

const leer = async (f: FileHandle, desde: number, largo: number) => {
  const b = Buffer.allocUnsafe(largo);
  for (let n = 0; n < largo;) {
    const { bytesRead } = await f.read(b, n, largo - n, desde + n);
    if (!bytesRead) throw new ErrorNube('archivo', 'El archivo cambió mientras se subía.');
    n += bytesRead;
  }
  return b;
};

/** Sube por trozos. Si un trozo falla, pregunta por dónde va y sigue desde ahí. */
async function porTrozos(f: FileHandle, size: number, url: string): Promise<Item> {
  let desde = 0, fallos = 0;
  while (desde < size) {
    const b = await leer(f, desde, Math.min(TROZO, size - desde));
    const r = await fetch(url, { method: 'PUT', body: new Uint8Array(b), signal: AbortSignal.timeout(300_000),
      headers: { 'Content-Range': `bytes ${desde}-${desde + b.length - 1}/${size}` } }).catch(() => null);
    if (r?.status === 200 || r?.status === 201) return (await r.json()) as Item;
    if (r?.status === 202) {
      const j = (await r.json()) as { nextExpectedRanges?: string[] };
      desde = Number.parseInt(j.nextExpectedRanges?.[0] ?? '', 10) || desde + b.length;
      fallos = 0;
      continue;
    }
    if (r?.status === 404) throw new ErrorNube('sesion', 'OneDrive cerró la subida a la mitad.', 404);
    if (++fallos >= INTENTOS) throw r ? traducir(r.status, String(r.status)) : new ErrorNube('sin_conexion', 'No hubo conexión con OneDrive.');
    if (r && r.status !== 416 && r.status !== 429 && r.status < 500) throw traducir(r.status, String(r.status));
    await r?.body?.cancel();
    await pausa(fallos, r ?? undefined);
    const e = await pedir(url, {}, null, [404]);
    if (e.status === 404) throw new ErrorNube('sesion', 'OneDrive cerró la subida a la mitad.', 404);
    const j = (await e.json()) as { nextExpectedRanges?: string[] };
    const sigue = Number.parseInt(j.nextExpectedRanges?.[0] ?? '', 10);
    if (Number.isFinite(sigue)) desde = sigue;
  }
  throw new ErrorNube('sesion', 'OneDrive no confirmó la subida.');
}

async function huella(f: FileHandle, size: number) {
  const q = new QuickXor();
  for (let i = 0; i < size; i += TROZO) q.sumar(await leer(f, i, Math.min(TROZO, size - i)));
  return q.base64();
}

/** Cuando OneDrive no dice la huella, se baja lo subido y se calcula aquí. */
async function huellaAlla(permiso: DarPermiso, item: string) {
  const r = await pedir(`${env().GRAPH_BASE_URL}/me/drive/items/${encodeURIComponent(item)}/content`, {}, permiso), q = new QuickXor();
  if (r.body) for await (const b of r.body as unknown as AsyncIterable<Uint8Array>) q.sumar(b);
  return q.base64();
}

/**
 * Sube `local` a `destino` (ruta dentro de la carpeta de Ecognia), lo reemplaza si existe y comprueba que llegó igual.
 * `chico`: hasta qué tamaño va de una vez; con 0 va siempre por trozos (la prueba de conexión).
 */
export async function subir(permiso: DarPermiso, local: string, destino: string, chico = CHICO): Promise<Item> {
  const f = await open(local, 'r'), base = `${env().GRAPH_BASE_URL}${RAIZ}:/${encodeURI(destino)}:`;
  try {
    const { size } = await f.stat();
    const mandar = async () => {
      if (size <= chico) {
        const r = await pedir(`${base}/content`, { method: 'PUT', body: new Uint8Array(await leer(f, 0, size)), headers: { 'Content-Type': 'application/octet-stream' } }, permiso);
        return (await r.json()) as Item;
      }
      const s = await pedir(`${base}/createUploadSession`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'replace' } }) }, permiso);
      return porTrozos(f, size, ((await s.json()) as { uploadUrl: string }).uploadUrl);
    };
    let it = await mandar().catch((e: unknown) => {
      if (e instanceof ErrorNube && e.codigo === 'sesion') return mandar(); // se empieza de nuevo, una vez
      throw e;
    });
    // La huella a veces tarda un momento en salir
    for (let n = 1; !it.file?.hashes?.quickXorHash && n <= 2; n++) {
      await pausa(n);
      it = (await (await pedir(`${env().GRAPH_BASE_URL}/me/drive/items/${encodeURIComponent(it.id)}`, {}, permiso)).json()) as Item;
    }
    if (it.size !== size || (it.file?.hashes?.quickXorHash ?? (await huellaAlla(permiso, it.id))) !== (await huella(f, size))) {
      await borrar(permiso, it.id).catch(() => undefined);
      throw new ErrorNube('distinto', 'Lo que llegó a OneDrive no es igual a lo que se mandó.');
    }
    return it;
  } finally {
    await f.close();
  }
}

/** Borrar lo que ya no está también cuenta como borrado. Queda en la papelera de OneDrive. */
export const borrar = async (permiso: DarPermiso, item: string) => {
  const r = await pedir(`${env().GRAPH_BASE_URL}/me/drive/items/${encodeURIComponent(item)}`, { method: 'DELETE' }, permiso, [404]);
  await r.body?.cancel();
};

/** Lo que hay en una carpeta; vacío si no existe. */
export async function listar(permiso: DarPermiso, carpeta: string): Promise<Item[]> {
  const todo: Item[] = [], base = env().GRAPH_BASE_URL;
  let url: string | undefined = `${base}${RAIZ}:/${encodeURI(carpeta)}:/children?$select=id,name,size&$top=999`;
  while (url) {
    const r = await pedir(url, {}, permiso, [404]);
    if (r.status === 404) return todo;
    const j = (await r.json()) as { value: Item[]; '@odata.nextLink'?: string };
    todo.push(...j.value);
    const sigue = j['@odata.nextLink'];
    if (sigue && new URL(sigue).origin !== new URL(base).origin) throw new ErrorNube('direccion', 'OneDrive devolvió una dirección extraña.');
    url = sigue;
  }
  return todo;
}
