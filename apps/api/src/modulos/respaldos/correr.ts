import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import type { PoolClient } from 'pg';
import { respaldosQueSobran, tocaPrueba } from '@ecovita/shared';
import { carpetaArchivos } from '@/lib/archivos';
import { HttpError, resumenError } from '@/lib/http';
import { ej, fechaTexto, pg, sel, uno } from '@/lib/pg';
import { exportar, type Totales } from './exportar';
import { ErrorPrueba, probar } from './probar';
import { cifrador, type Llave } from './sobre';

/** Hacer un respaldo (res-1): exportar → comprimir → cifrar → comprobar el disco → anotar → aplicar la regla 7/4/12. */
export const carpetaRespaldos = () => path.join(carpetaArchivos(), 'respaldos');
export const claveActiva = () => uno<{ publica: string; huella: string; creado_en: Date }>('SELECT publica, huella, creado_en FROM sistema.respaldo_claves WHERE activa');

/** El archivo está y mide lo que se anotó. Una fila sin su archivo no es un respaldo. */
export const archivoBien = async (r: { archivo: string | null; bytes: number | null }) =>
  !!r.archivo && (await stat(path.join(carpetaRespaldos(), path.basename(r.archivo))).then((s) => s.size === r.bytes, () => false));

/** Los respaldos listos cuyo archivo sigue entero en el disco, del más nuevo al más viejo. */
export async function listosEnteros() {
  const filas = await sel<{ id: number; tipo: 'auto' | 'manual'; creado_en: Date; archivo: string; bytes: number }>(
    "SELECT id, tipo, creado_en, archivo, bytes FROM sistema.respaldos WHERE estado = 'listo' AND deleted_at IS NULL ORDER BY creado_en DESC, id DESC");
  const bien = await Promise.all(filas.map(archivoBien));
  return filas.filter((_, i) => bien[i]);
}

/** Un respaldo sin señal de vida en 10 minutos se cortó (reinicio del servidor): libera el candado. */
export async function cerrarCortados() {
  await ej(`UPDATE sistema.respaldos SET estado = 'error', fin_en = now(), error = 'Se cortó a la mitad (el servidor se reinició).'
       WHERE estado = 'en_curso' AND latido_en < now() - interval '10 minutes'`);
  // Una prueba cortada no dice nada del respaldo: se olvida y se repite con el siguiente
  await ej("UPDATE sistema.respaldos SET prueba = NULL, prueba_en = NULL WHERE prueba = 'en_curso' AND latido_en < now() - interval '10 minutes'");
}

/** Aparta el turno y devuelve su id. El índice único deja pasar un solo respaldo a la vez. */
export async function apartar(tipo: 'auto' | 'manual', uid: number | null): Promise<{ id: number; publica: string }> {
  const clave = await claveActiva();
  if (!clave) throw new HttpError(409, 'Primero crea la clave de recuperación.', 'sin_clave');
  await cerrarCortados();
  const f = await uno<{ id: number }>(
    `INSERT INTO sistema.respaldos (tipo, huella, creado_por) VALUES (:tipo, :h, :uid)
     ON CONFLICT DO NOTHING RETURNING id`, { tipo, h: clave.huella, uid });
  if (!f) throw new HttpError(409, 'Ya hay un respaldo en curso. Espera a que termine.', 'en_curso');
  return { id: f.id, publica: clave.publica };
}

const huellaArchivo = async (ruta: string) => {
  const h = createHash('sha256');
  for await (const b of createReadStream(ruta)) h.update(b as Buffer);
  return h.digest('hex');
};

/** Corre el respaldo apartado y, una vez al mes o si se pide, prueba a restaurarlo. Nunca lanza: todo queda en la tabla. */
export async function correr(id: number, publica: string, conPrueba = false): Promise<boolean> {
  const dir = carpetaRespaldos(), nombre = `ecognia-${fechaTexto(new Date()).replace(/[-:]/g, '').replace(' ', '-')}-${id}.eco`;
  const temporal = path.join(dir, `${nombre}.tmp`), tot: Totales = { tablas: 0, filas: 0 };
  let ultimo = Date.now(), llave: Llave | undefined, probando = false;
  const latido = () => {
    if (Date.now() - ultimo < 30_000) return;
    ultimo = Date.now();
    void ej('UPDATE sistema.respaldos SET latido_en = now() WHERE id = :id', { id }).catch(() => undefined);
  };
  try {
    await mkdir(dir, { recursive: true });
    await quitarFallidos();
    await ej('UPDATE sistema.respaldos SET archivo = :nombre WHERE id = :id', { id, nombre }); // si se corta, se sabe qué borrar
    const h = createHash('sha256');
    const medir = new Transform({ transform(b: Buffer, _e, ok) { h.update(b); ok(null, b); } });
    await conConexion((c) => pipeline(Readable.from(exportar(c, tot, latido)), createGzip({ level: 6 }), cifrador(publica, (l) => { llave = l; }), medir, createWriteStream(temporal, { flags: 'wx', mode: 0o600 })));
    // Se vuelve a leer del disco: un archivo a medias no cuenta como respaldo
    const sha = h.digest('hex');
    if ((await huellaArchivo(temporal)) !== sha) throw new Error('El archivo guardado no coincide con lo que se escribió.');
    const { size } = await stat(temporal);
    await rename(temporal, path.join(dir, nombre));
    probando = conPrueba || await leTocaPrueba();
    // «Listo» y «probando» en el mismo paso: nadie puede empezar otro respaldo entre los dos
    const n = await ej(`UPDATE sistema.respaldos SET estado = 'listo', prueba = :prueba, prueba_en = CASE WHEN :prueba::text IS NULL THEN NULL ELSE now() END, bytes = :size, sha256 = :sha, tablas = :t, filas = :f, fin_en = now(), latido_en = now()
      WHERE id = :id AND estado = 'en_curso'`, { id, size, sha, prueba: probando ? 'en_curso' : null, t: tot.tablas, f: tot.filas });
    if (!n) throw new Error('Tardó demasiado sin dar señal y se dio por cortado.');
  } catch (e) {
    console.error('[respaldos]', resumenError(e));
    const codigo = (e as { code?: string }).code;
    const motivo = codigo === 'ENOSPC' ? 'No queda espacio en el disco del servidor.' : codigo ? `No se pudo completar (código ${codigo}).` : (e as Error).message.slice(0, 300);
    await ej("UPDATE sistema.respaldos SET estado = 'error', error = :motivo, fin_en = now() WHERE id = :id", { id, motivo }).catch(() => undefined);
    await quitarFallidos().catch(() => undefined);
    llave?.clave.fill(0);
    return false;
  }
  await limpiar().catch((e: unknown) => console.warn('[respaldos] limpieza:', resumenError(e)));
  if (probando) await hacerPrueba(id, path.join(dir, nombre), llave!, tot, latido).catch((e: unknown) => console.warn('[respaldos] prueba:', resumenError(e)));
  llave?.clave.fill(0);
  return true;
}

/** ¿Le toca la prueba a este respaldo? La última que se intentó y cómo salió lo dicen. */
const leTocaPrueba = async () => {
  const u = await uno<{ en: Date; bien: boolean }>("SELECT prueba_en AS en, prueba = 'bien' AS bien FROM sistema.respaldos WHERE prueba IN ('bien', 'mal', 'no_pudo') ORDER BY prueba_en DESC LIMIT 1");
  return tocaPrueba(u ?? null);
};

/** res-3: `mal` = el respaldo no sirve; `no_pudo` = la prueba no se pudo hacer (la base o el disco), y se repite. */
async function hacerPrueba(id: number, ruta: string, llave: Llave, tot: Totales, latido: () => void) {
  let prueba = 'bien', motivo: string | null = null;
  try {
    await conConexion((c) => probar(c, ruta, llave, tot, latido));
  } catch (e) {
    console.error('[respaldos] prueba:', resumenError(e));
    // 22xxx y 23xxx: los datos no vuelven a entrar en su tabla, así que lo que falla es el respaldo
    const codigo = (e as { code?: string }).code, datos = /^2[23]/.test(codigo ?? '');
    prueba = e instanceof ErrorPrueba || datos ? 'mal' : 'no_pudo';
    motivo = e instanceof ErrorPrueba ? e.message : `${datos ? 'Hay datos que no vuelven a entrar en su tabla' : 'La prueba no se pudo completar'}${codigo ? ` (código ${codigo})` : ''}.`;
  }
  await ej('UPDATE sistema.respaldos SET prueba = :prueba, prueba_en = now(), prueba_error = :motivo WHERE id = :id', { id, prueba, motivo });
}

/** Una conexión propia. Si algo falla se cierra de verdad: una con la transacción a medias no puede volver al pool. */
async function conConexion(fn: (c: PoolClient) => Promise<void>) {
  const c = await pg().connect();
  let bien = false;
  try { await fn(c); bien = true; } finally { c.release(!bien); }
}

/** Borra del disco lo que dejaron los respaldos fallidos o cortados. Nunca toca un archivo que no esté en la tabla. */
async function quitarFallidos() {
  for (const r of await sel<{ id: number; archivo: string }>("SELECT id, archivo FROM sistema.respaldos WHERE estado = 'error' AND archivo IS NOT NULL")) {
    const ruta = path.join(carpetaRespaldos(), path.basename(r.archivo));
    await Promise.all([rm(ruta, { force: true }), rm(`${ruta}.tmp`, { force: true })]);
    await ej('UPDATE sistema.respaldos SET archivo = NULL WHERE id = :id', { id: r.id });
  }
}

/** Borra lo que sobra de la regla 7/4/12. Solo cuentan los archivos enteros: uno perdido no hace borrar otro bueno. */
export async function limpiar() {
  const listos = await listosEnteros();
  const sobran = new Set(respaldosQueSobran(listos.map((r) => ({ ...r, creado_en: r.creado_en.toISOString() }))));
  for (const r of listos.filter((x) => sobran.has(x.id))) {
    await rm(path.join(carpetaRespaldos(), path.basename(r.archivo)), { force: true });
    await ej('UPDATE sistema.respaldos SET deleted_at = now() WHERE id = :id', { id: r.id });
  }
}
