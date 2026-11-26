/**
 * Base local del POS sin conexión (pos-3): IndexedDB con cada valor cifrado con AES-GCM. La llave es una CryptoKey
 * **no exportable** que vive en la misma base: el JS de otra página no la puede sacar y en el disco solo hay datos
 * cifrados. Dos almacenes: `kv` (equipo, bloques, catálogo, ajustes, cajeros con PIN) y `cola` (ventas sin subir).
 */
const NOMBRE = 'ecognia-pos', VERSION = 1;
let base: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  base ??= new Promise((ok, mal) => {
    const r = indexedDB.open(NOMBRE, VERSION);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('cola', { keyPath: 'uuid' }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { base = null; mal(r.error ?? new Error('No se pudo abrir la base local del POS.')); };
  });
  return base;
}

function pedir<T>(almacen: 'kv' | 'cola', modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return abrir().then((db) => new Promise<T>((ok, mal) => {
    const r = fn(db.transaction(almacen, modo).objectStore(almacen));
    r.onsuccess = () => ok(r.result as T);
    r.onerror = () => mal(r.error ?? new Error('Error de la base local del POS.'));
  }));
}

let llaveP: Promise<CryptoKey> | null = null;
function llave(): Promise<CryptoKey> {
  llaveP ??= (async () => {
    const ya = await pedir<CryptoKey | undefined>('kv', 'readonly', (s) => s.get('__llave'));
    if (ya) return ya;
    const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await pedir('kv', 'readwrite', (s) => s.put(k, '__llave'));
    return k;
  })();
  return llaveP;
}

interface Cifrado { iv: Uint8Array<ArrayBuffer>; d: ArrayBuffer }
async function cifrar(v: unknown): Promise<Cifrado> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, d: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llave(), new TextEncoder().encode(JSON.stringify(v))) };
}
async function descifrar<T>(c: Cifrado | undefined): Promise<T | null> {
  if (!c) return null;
  try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: c.iv }, await llave(), c.d))) as T; }
  catch { return null; }
}

export const guardar = async (k: string, v: unknown) => { const c = await cifrar(v); await pedir('kv', 'readwrite', (s) => s.put(c, k)); };
export const leer = async <T,>(k: string) => descifrar<T>(await pedir<Cifrado | undefined>('kv', 'readonly', (s) => s.get(k)));
export const borrar = async (k: string) => { await pedir('kv', 'readwrite', (s) => s.delete(k)); };

/** Cola de ventas sin subir: la clave es el UUID de la venta (el mismo que usará la API para no duplicarla). */
export async function encolar(uuid: string, venta: unknown) {
  const c = await cifrar(venta);
  await pedir('cola', 'readwrite', (s) => s.put({ uuid, creado: Date.now(), ...c }));
}
export async function cola<T>(): Promise<T[]> {
  const filas = await pedir<(Cifrado & { uuid: string; creado: number })[]>('cola', 'readonly', (s) => s.getAll());
  const out = await Promise.all(filas.sort((a, b) => a.creado - b.creado).map((f) => descifrar<T>(f)));
  return out.filter((x): x is Awaited<T> => x != null) as T[];
}
export const contarCola = () => pedir<number>('cola', 'readonly', (s) => s.count());
export const quitarDeCola = async (uuid: string) => { await pedir('cola', 'readwrite', (s) => s.delete(uuid)); };
