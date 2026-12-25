import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { respaldosQueSobran } from '@ecovita/shared';
import { carpetaArchivos } from '@/lib/archivos';
import { HttpError, resumenError } from '@/lib/http';
import { ej, fechaTexto, pg, sel, uno } from '@/lib/pg';
import { exportar, type Totales } from './exportar';
import { cifrador } from './sobre';

/** Hacer un respaldo (res-1): exportar → comprimir → cifrar → comprobar el disco → anotar → aplicar la regla 7/4/12. */
export const carpetaRespaldos = () => path.join(carpetaArchivos(), 'respaldos');
export const claveActiva = () => uno<{ publica: string; huella: string; creado_en: Date }>('SELECT publica, huella, creado_en FROM sistema.respaldo_claves WHERE activa');

/** Un respaldo sin señal de vida en 10 minutos se cortó (reinicio del servidor): libera el candado. */
export const cerrarCortados = () =>
  ej(`UPDATE sistema.respaldos SET estado = 'error', fin_en = now(), error = 'Se cortó a la mitad (el servidor se reinició).'
       WHERE estado = 'en_curso' AND latido_en < now() - interval '10 minutes'`);

/** Aparta el turno y devuelve su id. El índice único deja pasar un solo respaldo a la vez. */
export async function apartar(tipo: 'auto' | 'manual', uid: number | null): Promise<{ id: number; publica: string }> {
  const clave = await claveActiva();
  if (!clave) throw new HttpError(409, 'Primero crea la clave de recuperación.', 'sin_clave');
  await cerrarCortados();
  const f = await uno<{ id: number }>(
    `INSERT INTO sistema.respaldos (tipo, huella, creado_por) VALUES (:tipo, :h, :uid)
     ON CONFLICT (estado) WHERE estado = 'en_curso' DO NOTHING RETURNING id`, { tipo, h: clave.huella, uid });
  if (!f) throw new HttpError(409, 'Ya hay un respaldo en curso. Espera a que termine.', 'en_curso');
  return { id: f.id, publica: clave.publica };
}

const huellaArchivo = async (ruta: string) => {
  const h = createHash('sha256');
  for await (const b of createReadStream(ruta)) h.update(b as Buffer);
  return h.digest('hex');
};

/** Corre el respaldo apartado. Nunca lanza: el resultado queda en la tabla. */
export async function correr(id: number, publica: string): Promise<boolean> {
  const dir = carpetaRespaldos(), nombre = `ecognia-${fechaTexto(new Date()).replace(/[-:]/g, '').replace(' ', '-')}-${id}.eco`;
  const temporal = path.join(dir, `${nombre}.tmp`), tot: Totales = { tablas: 0, filas: 0 };
  let ultimo = Date.now();
  const latido = () => {
    if (Date.now() - ultimo < 30_000) return;
    ultimo = Date.now();
    void ej('UPDATE sistema.respaldos SET latido_en = now() WHERE id = :id', { id }).catch(() => undefined);
  };
  try {
    await mkdir(dir, { recursive: true });
    const h = createHash('sha256');
    const medir = new Transform({ transform(b: Buffer, _e, ok) { h.update(b); ok(null, b); } });
    const c = await pg().connect();
    try {
      await pipeline(Readable.from(exportar(c, tot, latido)), createGzip({ level: 6 }), cifrador(publica), medir, createWriteStream(temporal, { flags: 'wx', mode: 0o600 }));
    } finally {
      c.release();
    }
    // Se vuelve a leer del disco: un archivo a medias no cuenta como respaldo
    const sha = h.digest('hex');
    if ((await huellaArchivo(temporal)) !== sha) throw new Error('El archivo guardado no coincide con lo que se escribió.');
    const { size } = await stat(temporal);
    await rename(temporal, path.join(dir, nombre));
    await ej(`UPDATE sistema.respaldos SET estado = 'listo', archivo = :nombre, bytes = :size, sha256 = :sha, tablas = :t, filas = :f, fin_en = now(), latido_en = now() WHERE id = :id`,
      { id, nombre, size, sha, t: tot.tablas, f: tot.filas });
  } catch (e) {
    console.error('[respaldos]', resumenError(e));
    await rm(temporal, { force: true }).catch(() => undefined);
    const codigo = (e as { code?: string }).code;
    const motivo = codigo === 'ENOSPC' ? 'No queda espacio en el disco del servidor.' : codigo ? `No se pudo completar (código ${codigo}).` : (e as Error).message.slice(0, 300);
    await ej("UPDATE sistema.respaldos SET estado = 'error', error = :motivo, fin_en = now() WHERE id = :id", { id, motivo }).catch(() => undefined);
    return false;
  }
  await limpiar().catch((e: unknown) => console.warn('[respaldos] limpieza:', resumenError(e)));
  return true;
}

/** Borra lo que sobra de la regla 7/4/12 y los .tmp de respaldos cortados. */
export async function limpiar() {
  const listos = await sel<{ id: number; tipo: 'auto' | 'manual'; creado_en: Date; archivo: string }>(
    "SELECT id, tipo, creado_en, archivo FROM sistema.respaldos WHERE estado = 'listo' AND deleted_at IS NULL");
  const sobran = new Set(respaldosQueSobran(listos.map((r) => ({ ...r, creado_en: r.creado_en.toISOString() }))));
  for (const r of listos.filter((x) => sobran.has(x.id))) {
    await rm(path.join(carpetaRespaldos(), path.basename(r.archivo)), { force: true });
    await ej('UPDATE sistema.respaldos SET deleted_at = now() WHERE id = :id', { id: r.id });
  }
  for (const n of await readdir(carpetaRespaldos())) {
    const ruta = path.join(carpetaRespaldos(), n);
    if (n.endsWith('.tmp') && Date.now() - (await stat(ruta)).mtimeMs > 86_400_000) await rm(ruta, { force: true });
  }
}
