import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { DIAS_SIN_ORIGINAL } from '@ecovita/shared';
import { resumenError } from '@/lib/http';
import { ej, pgConfigurado, sel } from '@/lib/pg';
import { avisarPorCorreo } from '../aviso';
import { carpetaRespaldos, claveActiva, listosEnteros } from '../correr';
import { ensobrar, esPerdida, nombreEnNube, recorrer, type Archivo } from './archivos';
import { MINUTOS_LATIDO, conexion, permisoDe } from './conexion';
import { ErrorNube, borrar, listar, subir, type DarPermiso } from './graph';

/**
 * Una vuelta de copia a OneDrive (res-2): primero los respaldos de la base y después los archivos nuevos o cambiados. Cada
 * uno se anota al terminar, así que una vuelta cortada sigue donde iba. La despierta el mismo reloj que los respaldos.
 */
const A_LA_VEZ = 3;
const FALLOS_SEGUIDOS = 5;
const MAX_MS = 3 * 3600_000;
const DIAS_REVISAR = 7;
/** Con estos no vale la pena seguir probando archivo por archivo. */
const CORTAN = new Set(['lleno', 'reconectar', 'secreto', 'sin_app', 'sin_conexion', 'soltado']);

interface Guardado { ruta: string; bytes: number; modificado: number; item: string; copia_bytes: number; falta_desde: Date | null }

/** Toma el turno, si nadie más está copiando. */
const tomar = () => ej(`UPDATE sistema.respaldo_nube SET latido_en = now()
  WHERE token IS NOT NULL AND NOT reconectar AND (latido_en IS NULL OR latido_en < now() - make_interval(mins => :m))`, { m: MINUTOS_LATIDO });

/** Nunca lanza: el resultado queda en sistema.respaldo_nube. */
export async function copiarNube(): Promise<{ ok: boolean; msg: string }> {
  if (!pgConfigurado()) return { ok: true, msg: 'sin base' };
  const [c, clave] = [await conexion(), await claveActiva()];
  if (!c || !clave) return { ok: true, msg: 'sin conectar' };
  if (!(await tomar())) return { ok: !c.reconectar, msg: c.reconectar ? 'hay que reconectar' : 'ya hay una copia en curso' };
  let suelto = false; // se desconectó o se conectó otra cuenta a mitad de la vuelta
  const latido = setInterval(() => void ej(`UPDATE sistema.respaldo_nube SET latido_en = now() WHERE token IS NOT NULL AND cuenta_id = :id AND date_trunc('milliseconds', conectado_en) = :d`,
    { id: c.cuenta_id, d: c.conectado_en }).then((n) => { suelto = !n; }, () => undefined), 20_000);
  let error: string | null = null, reconectar = false, total: number | null = null;
  try {
    const permiso = permisoDe(c), fin = Date.now() + MAX_MS;
    const sigue = () => { if (suelto) throw new ErrorNube('soltado', 'Se desconectó OneDrive.'); return Date.now() < fin; };
    await permiso(); // aunque hoy no haya nada que subir, se sabe enseguida si Microsoft retiró el permiso
    await limpiarTemporales();
    if (!c.revisada_en || Date.now() - c.revisada_en.getTime() > DIAS_REVISAR * 86_400_000) await revisar(permiso);
    await copiarBase(permiso, sigue);
    const r = await copiarArchivos(permiso, clave, sigue);
    total = r.total;
    if (r.fallidos) error = `No se pudieron copiar ${r.fallidos} archivos. ${r.motivo}`;
    else if (r.pendientes) error = `Quedan ${r.pendientes} archivos por copiar: siguen en la próxima hora.`;
  } catch (e) {
    reconectar = e instanceof ErrorNube && e.codigo === 'reconectar';
    error = e instanceof ErrorNube ? e.message : 'La copia se detuvo por un error del servidor. Se intenta otra vez en una hora.';
    console.error('[respaldos nube]', e instanceof ErrorNube ? `${e.estado} ${e.codigo}` : resumenError(e));
  } finally {
    clearInterval(latido);
  }
  await ej(`UPDATE sistema.respaldo_nube SET latido_en = NULL, error = :error, reconectar = :reconectar, total = coalesce(:total::int, total),
      completa_en = CASE WHEN :error::text IS NULL THEN now() ELSE completa_en END
    WHERE token IS NOT NULL AND cuenta_id = :id AND date_trunc('milliseconds', conectado_en) = :d`, { error, reconectar, total, id: c.cuenta_id, d: c.conectado_en })
    .catch((e: unknown) => console.error('[respaldos nube]', resumenError(e)));
  return { ok: !error, msg: error ?? 'copia al día' };
}

async function limpiarTemporales() {
  await mkdir(carpetaRespaldos(), { recursive: true });
  for (const f of await readdir(carpetaRespaldos())) if (/^nube-copia-.*\.tmp$/.test(f)) await rm(path.join(carpetaRespaldos(), f), { force: true });
}

/** Los respaldos de la base siguen la regla 7/4/12 del servidor: lo que allá se borra, aquí también. */
async function copiarBase(permiso: DarPermiso, sigue: () => boolean) {
  const con = new Set((await sel<{ id: number }>('SELECT id FROM sistema.respaldos WHERE nube_item IS NOT NULL AND deleted_at IS NULL')).map((r) => r.id));
  for (const r of (await listosEnteros()).filter((x) => !con.has(x.id))) {
    sigue();
    const it = await subir(permiso, path.join(carpetaRespaldos(), path.basename(r.archivo)), `base/${path.basename(r.archivo)}`);
    await ej('UPDATE sistema.respaldos SET nube_item = :it, nube_en = now() WHERE id = :id', { it: it.id, id: r.id });
  }
  for (const r of await sel<{ id: number; nube_item: string }>('SELECT id, nube_item FROM sistema.respaldos WHERE nube_item IS NOT NULL AND deleted_at IS NOT NULL')) {
    await borrar(permiso, r.nube_item);
    await ej('UPDATE sistema.respaldos SET nube_item = NULL WHERE id = :id', { id: r.id });
  }
}

async function copiarArchivos(permiso: DarPermiso, clave: { publica: string; huella: string }, sigue: () => boolean) {
  const ya = new Map((await sel<Guardado & Record<string, unknown>>('SELECT ruta, bytes, modificado, item, copia_bytes, falta_desde FROM sistema.respaldo_archivos')).map((g) => [g.ruta, g]));
  const cola: Archivo[] = [], vistos = new Set<string>(), volvieron: string[] = [];
  for await (const a of recorrer()) {
    vistos.add(a.ruta);
    const g = ya.get(a.ruta);
    if (!g || Number(g.bytes) !== a.bytes || Number(g.modificado) !== a.modificado) cola.push(a);
    else if (g.falta_desde) volvieron.push(a.ruta);
  }
  if (volvieron.length) await ej('UPDATE sistema.respaldo_archivos SET falta_desde = NULL WHERE ruta = ANY(:r)', { r: volvieron });
  await ej('UPDATE sistema.respaldo_nube SET total = :t WHERE token IS NOT NULL', { t: vistos.size }); // para el «N de M» mientras copia
  let fallidos = 0, seguidos = 0, motivo = '', hechos = 0;
  const uno = async (a: Archivo) => {
    const tmp = path.join(carpetaRespaldos(), `nube-copia-${randomUUID()}.tmp`);
    try {
      await ensobrar(a, clave.publica, tmp);
      const it = await subir(permiso, tmp, nombreEnNube(a.ruta));
      await ej(`INSERT INTO sistema.respaldo_archivos (ruta, bytes, modificado, huella, item, copia_bytes) VALUES (:ruta, :bytes, :modificado, :h, :item, :copia)
        ON CONFLICT (ruta) DO UPDATE SET bytes = excluded.bytes, modificado = excluded.modificado, huella = excluded.huella, item = excluded.item,
          copia_bytes = excluded.copia_bytes, subido_en = now(), falta_desde = NULL`, { ...a, h: clave.huella, item: it.id, copia: it.size });
      hechos++;
      seguidos = 0;
    } catch (e) {
      if ((e as { code?: string }).code === 'ENOENT') { hechos++; return; } // se borró antes de copiarlo
      if (e instanceof ErrorNube && CORTAN.has(e.codigo)) throw e;
      if ((e as { code?: string }).code === 'ENOSPC') throw new ErrorNube('disco', 'No queda espacio en el disco del servidor.');
      fallidos++;
      motivo = e instanceof ErrorNube ? e.message : 'El servidor no pudo leerlos.';
      console.error('[respaldos nube] archivo:', e instanceof ErrorNube ? `${e.estado} ${e.codigo}` : resumenError(e));
      if (++seguidos >= FALLOS_SEGUIDOS) throw new ErrorNube('varios', `Fallaron varios archivos seguidos. ${motivo}`);
    } finally {
      await rm(tmp, { force: true }).catch(() => undefined);
    }
  };
  let i = 0, cortar = false;
  const obrero = async () => {
    while (!cortar && i < cola.length && sigue()) await uno(cola[i++]!);
  };
  const r = await Promise.allSettled(Array.from({ length: A_LA_VEZ }, () => obrero().catch((e: unknown) => { cortar = true; throw e; })));
  const mal = r.find((x) => x.status === 'rejected');
  if (mal) throw mal.reason;
  await olvidar(permiso, [...ya.values()].filter((g) => !vistos.has(g.ruta)), ya.size);
  return { total: vistos.size, fallidos, motivo, pendientes: cola.length - hechos - fallidos };
}

/** Un archivo borrado en el servidor conserva su copia 90 días. */
async function olvidar(permiso: DarPermiso, faltan: Guardado[], habia: number) {
  if (!faltan.length) return;
  const nuevos = faltan.filter((g) => !g.falta_desde);
  if (esPerdida(nuevos.length, habia)) await avisarPorCorreo('respaldo_faltan_aviso', 'Faltan muchos archivos en el servidor',
    `En el servidor de Ecognia ya no están ${nuevos.length} archivos que antes estaban.\nSus copias siguen en OneDrive durante ${DIAS_SIN_ORIGINAL} días.\nSi no los borraste tú, hay que recuperarlos antes de ese plazo.`);
  if (nuevos.length) await ej('UPDATE sistema.respaldo_archivos SET falta_desde = now() WHERE ruta = ANY(:r)', { r: nuevos.map((g) => g.ruta) });
  for (const g of faltan.filter((x) => x.falta_desde && Date.now() - x.falta_desde.getTime() > DIAS_SIN_ORIGINAL * 86_400_000)) {
    await borrar(permiso, g.item);
    await ej('DELETE FROM sistema.respaldo_archivos WHERE ruta = :r', { r: g.ruta });
  }
}

/** Una vez por semana comprueba que las copias siguen en OneDrive y completas; la que falte o haya cambiado se vuelve a subir. */
async function revisar(permiso: DarPermiso) {
  const base = new Map((await listar(permiso, 'base')).map((x) => [x.id, x.size]));
  const resp = await sel<{ id: number; nube_item: string; bytes: number }>('SELECT id, nube_item, bytes FROM sistema.respaldos WHERE nube_item IS NOT NULL AND deleted_at IS NULL');
  const perdidos = resp.filter((r) => base.get(r.nube_item) !== Number(r.bytes)).map((r) => r.id);
  if (perdidos.length) await ej('UPDATE sistema.respaldos SET nube_item = NULL, nube_en = NULL WHERE id = ANY(:ids)', { ids: perdidos });

  const carpetas = new Map<string, Guardado[]>();
  for (const g of await sel<Guardado & Record<string, unknown>>('SELECT ruta, bytes, modificado, item, copia_bytes, falta_desde FROM sistema.respaldo_archivos')) {
    const k = path.posix.dirname(nombreEnNube(g.ruta));
    carpetas.set(k, [...(carpetas.get(k) ?? []), g]);
  }
  for (const [k, gs] of carpetas) {
    const hay = new Map((await listar(permiso, k)).map((x) => [x.id, x.size]));
    const faltan = gs.filter((g) => hay.get(g.item) !== Number(g.copia_bytes)).map((g) => g.ruta);
    if (faltan.length) await ej('DELETE FROM sistema.respaldo_archivos WHERE ruta = ANY(:r)', { r: faltan });
  }
  await ej('UPDATE sistema.respaldo_nube SET revisada_en = now() WHERE token IS NOT NULL');
}
