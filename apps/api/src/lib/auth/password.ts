import bcrypt from 'bcryptjs';
import { Worker } from 'node:worker_threads';

/**
 * LAT-001 (auditoría 27-dic-2026): bcryptjs calcula en el hilo único de Node (~0,4 s a costo 12) y mientras alguien
 * entraba nadie más recibía respuesta. Ahora el cálculo corre en hilos aparte (worker_threads) con el mismo bcryptjs:
 * mismas claves, mismo costo y sin módulos nativos (el paquete se arma en Linux y corre en el IIS de Windows, donde un
 * binario de Linux no cargaría). Si el hilo no arranca, se calcula aquí como antes: el login nunca se cae por esto.
 * bcryptjs va en serverExternalPackages (next.config.ts) para que exista en node_modules y el hilo lo encuentre.
 */
const CODIGO = `
const b = require('bcryptjs');
const { parentPort } = require('node:worker_threads');
parentPort.on('message', ({ id, op, a, c }) => {
  try { parentPort.postMessage({ id, r: op === 'comparar' ? b.compareSync(a, c) : b.hashSync(a, c) }); }
  catch (e) { parentPort.postMessage({ id, e: String(e && e.message || e) }); }
});`;

type Pendiente = { ok: (v: unknown) => void; mal: (e: Error) => void; h: Hilo; local: () => Promise<unknown> };
type Hilo = { w: Worker; ocupados: number };
const HILOS = 2;
const hilos: Hilo[] = [];
const pendientes = new Map<number, Pendiente>();
let siguiente = 0;
let sinHilos = false;

function nuevoHilo(): Hilo | null {
  try {
    const w = new Worker(CODIGO, { eval: true });
    const h: Hilo = { w, ocupados: 0 };
    w.unref();
    w.on('message', (m: { id: number; r?: unknown; e?: string }) => {
      const p = pendientes.get(m.id);
      if (!p) return;
      pendientes.delete(m.id);
      h.ocupados--;
      if (m.e !== undefined) p.mal(new Error(m.e)); else p.ok(m.r);
    });
    // El hilo murió (no encontró bcryptjs, sin memoria…): lo que esperaba se calcula aquí y no se vuelven a usar hilos
    const caido = () => {
      sinHilos = true;
      quitar(h);
      for (const [id, p] of pendientes) if (p.h === h) { pendientes.delete(id); p.local().then(p.ok, p.mal); }
    };
    w.on('error', caido);
    w.on('exit', caido);
    return h;
  } catch {
    sinHilos = true;
    return null;
  }
}

function quitar(h: Hilo) {
  const i = hilos.indexOf(h);
  if (i >= 0) hilos.splice(i, 1);
}

function enHilo<T>(op: 'comparar' | 'hash', a: string, c: string | number, local: () => Promise<T>): Promise<T> {
  if (sinHilos) return local();
  let h = hilos.length < HILOS ? nuevoHilo() : null;
  if (h) hilos.push(h);
  h = hilos.reduce<Hilo | null>((m, x) => (!m || x.ocupados < m.ocupados ? x : m), null);
  if (!h) return local();
  const id = ++siguiente;
  h.ocupados++;
  const hilo = h;
  return new Promise<T>((ok, mal) => {
    pendientes.set(id, { ok: ok as (v: unknown) => void, mal, h: hilo, local });
    hilo.w.ref();
    hilo.w.postMessage({ id, op, a, c });
  }).finally(() => { if (hilo.ocupados <= 0) hilo.w.unref(); });
}

/**
 * PHP `password_hash()` genera bcrypt con prefijo `$2y$`. Es el mismo algoritmo que `$2b$`,
 * así que se normaliza el prefijo antes de comparar con bcryptjs.
 */
export function verificarPassword(plano: string, hash: string): Promise<boolean> {
  const normal = hash.startsWith('$2y$') ? `$2b$${hash.slice(4)}` : hash;
  return enHilo('comparar', plano, normal, () => bcrypt.compare(plano, normal));
}

/**
 * Hash con el formato de PHP (seg_hash: bcrypt costo 12, prefijo `$2y$`), así el CRM lo reconoce como suyo
 * y su password_needs_rehash() no lo vuelve a generar.
 */
export async function hashPassword(plano: string): Promise<string> {
  return (await enHilo('hash', plano, 12, () => bcrypt.hash(plano, 12))).replace(/^\$2[ab]\$/, '$2y$');
}

/** ¿Hay que regenerarlo al costo actual? (password_needs_rehash con costo 12) */
export const necesitaRehash = (hash: string) => !/^\$2[aby]\$/.test(hash) || bcrypt.getRounds(hash.replace(/^\$2y\$/, '$2b$')) !== 12;

let relleno: Promise<string> | undefined;

/** Hash de relleno para igualar el tiempo de respuesta cuando el usuario no existe. */
export function hashRelleno(): Promise<string> {
  relleno ??= hashPassword('relleno-sin-uso').then((h) => h.replace(/^\$2y\$/, '$2b$'));
  return relleno;
}
