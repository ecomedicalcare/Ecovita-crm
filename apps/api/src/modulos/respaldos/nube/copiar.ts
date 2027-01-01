import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { DIAS_SIN_ORIGINAL } from '@ecovita/shared';
import { resumenError } from '@/lib/http';
import { ej, pgConfigurado, sel, tx, uno } from '@/lib/pg';
import { avisarPorCorreo } from '../aviso';
import { carpetaRespaldos, claveActiva, listosEnteros } from '../correr';
import { Cambio, ensobrar, esPerdida, nombreEnNube, recorrer, type Archivo } from './archivos';
import { MINUTOS_LATIDO, conexion, permisoDe } from './conexion';
import { ErrorNube, borrar, listar, subir, type DarPermiso } from './graph';

/**
 * Una vuelta de copia a OneDrive (res-2): primero los respaldos de la base y después los archivos nuevos o cambiados. Cada
 * uno se anota al terminar, así que una vuelta cortada sigue donde iba. La despierta el mismo reloj que los respaldos.
 * Lo que falla no frena lo demás, y la vuelta solo cuenta como completa si no quedó nada.
 */
const A_LA_VEZ = 3;
const FALLOS_SEGUIDOS = 5;
const MAX_MS = 3 * 3600_000;
const DIAS_REVISAR = 7;
/** Con estos no vale la pena seguir probando archivo por archivo. */
const CORTAN = new Set(['lleno', 'reconectar', 'secreto', 'sin_app', 'sin_conexion', 'soltado', 'espera']);

interface Guardado { ruta: string; bytes: number; modificado: number; huella: string; item: string; copia_bytes: number; falta_desde: Date | null; borrado_ok: boolean }
const GUARDADOS = 'SELECT ruta, bytes, modificado, huella, item, copia_bytes, falta_desde, borrado_ok FROM sistema.respaldo_archivos';
const guardados = () => sel<Guardado & Record<string, unknown>>(GUARDADOS);

/** Lo que comparten los pasos de una vuelta. `anotar` solo escribe si la vuelta sigue siendo la vigente. */
interface Vuelta { permiso: DarPermiso; anotar: (sql: string, p?: Record<string, unknown>) => Promise<void>; sigue: () => boolean }

/** Nunca lanza: el resultado queda en sistema.respaldo_nube. */
export async function copiarNube(): Promise<{ ok: boolean; msg: string }> {
  if (!pgConfigurado()) return { ok: true, msg: 'sin base' };
  const id = randomUUID(), clave = await claveActiva();
  if (!clave) return { ok: true, msg: 'sin clave de recuperación' };
  // Toma el turno, si nadie más está copiando
  const tomada = await ej(`UPDATE sistema.respaldo_nube SET latido_en = now(), vuelta = :id, error = NULL
    WHERE token IS NOT NULL AND NOT reconectar AND (latido_en IS NULL OR latido_en < now() - make_interval(mins => :m))`, { id, m: MINUTOS_LATIDO });
  const c = await conexion();
  if (!c) return { ok: true, msg: 'sin conectar' };
  if (!tomada) return c.reconectar ? { ok: false, msg: 'Hay que volver a conectar OneDrive.' } : { ok: true, msg: 'ya hay una copia en curso' };

  let suelta = false; // se desconectó, se conectó otra cuenta o otra vuelta tomó el turno
  const latido = setInterval(() => void ej('UPDATE sistema.respaldo_nube SET latido_en = now() WHERE vuelta = :id', { id }).then((n) => { suelta = !n; }, () => undefined), 20_000);
  const soltado = () => new ErrorNube('soltado', 'La conexión con OneDrive cambió durante la copia.');
  const fin = Date.now() + MAX_MS;
  const v: Vuelta = {
    permiso: permisoDe(c, id),
    sigue: () => { if (suelta) throw soltado(); return Date.now() < fin; },
    // El bloqueo de la fila impide que `conectar` vacíe las tablas entre la pregunta y la escritura
    anotar: (sql, p = {}) => tx(async (t) => {
      if (!(await uno('SELECT 1 AS si FROM sistema.respaldo_nube WHERE vuelta = :id FOR SHARE', { id }, t))) { suelta = true; throw soltado(); }
      await ej(sql, p, t);
    }),
  };
  let error: string | null = null, reconectar = false;
  try {
    await v.permiso(); // aunque hoy no haya nada que subir, se sabe enseguida si Microsoft retiró el permiso
    await limpiarTemporales();
    if (!c.revisada_en || Date.now() - c.revisada_en.getTime() > DIAS_REVISAR * 86_400_000) await revisar(v);
    error = [await copiarBase(v), await copiarArchivos(v, clave)].filter(Boolean).join(' ') || null;
  } catch (e) {
    reconectar = e instanceof ErrorNube && e.codigo === 'reconectar';
    error = e instanceof ErrorNube ? e.message : 'La copia se detuvo por un error del servidor. Se intenta otra vez en una hora.';
    console.error('[respaldos nube]', e instanceof ErrorNube ? `${e.estado} ${e.codigo}` : resumenError(e));
  } finally {
    clearInterval(latido);
  }
  await ej(`UPDATE sistema.respaldo_nube SET latido_en = NULL, vuelta = NULL, error = :error, reconectar = :reconectar,
      completa_en = CASE WHEN :error::text IS NULL THEN now() ELSE completa_en END WHERE vuelta = :id`, { error, reconectar, id })
    .catch((e: unknown) => console.error('[respaldos nube]', resumenError(e)));
  return { ok: !error, msg: error ?? 'copia al día' };
}

/** Los temporales de una vuelta muerta. Los recientes pueden ser de una que todavía está soltando el turno. */
async function limpiarTemporales() {
  const dir = carpetaRespaldos();
  await mkdir(dir, { recursive: true });
  for (const f of (await readdir(dir)).filter((x) => /^nube-.*\.tmp$/.test(x))) {
    const s = await stat(path.join(dir, f)).catch(() => null);
    if (s && Date.now() - s.mtimeMs > MAX_MS + 3600_000) await rm(path.join(dir, f), { force: true }).catch(() => undefined);
  }
}

/** Anota la falla y sigue, salvo que sea de las que cortan la vuelta. */
function fallo(e: unknown): string {
  if (e instanceof ErrorNube && CORTAN.has(e.codigo)) throw e;
  console.error('[respaldos nube] archivo:', e instanceof ErrorNube ? `${e.estado} ${e.codigo}` : resumenError(e));
  if ((e as { code?: string }).code === 'ENOSPC') return 'No queda espacio en el disco del servidor.';
  return e instanceof ErrorNube ? e.message : 'El servidor no pudo leerlos.';
}

/** Los respaldos de la base siguen la regla 7/4/12 del servidor: lo que allá se borra, aquí también. */
async function copiarBase(v: Vuelta): Promise<string> {
  const con = new Set((await sel<{ id: number }>('SELECT id FROM sistema.respaldos WHERE nube_item IS NOT NULL AND deleted_at IS NULL')).map((r) => r.id));
  let fallidos = 0, motivo = '';
  for (const r of (await listosEnteros()).filter((x) => !con.has(x.id))) {
    v.sigue();
    try {
      const it = await subir(v.permiso, path.join(carpetaRespaldos(), path.basename(r.archivo)), `base/${path.basename(r.archivo)}`);
      await v.anotar('UPDATE sistema.respaldos SET nube_item = :it, nube_en = now() WHERE id = :id', { it: it.id, id: r.id });
    } catch (e) { motivo = fallo(e); fallidos++; }
  }
  for (const r of await sel<{ id: number; nube_item: string }>('SELECT id, nube_item FROM sistema.respaldos WHERE nube_item IS NOT NULL AND deleted_at IS NOT NULL')) {
    v.sigue();
    await borrar(v.permiso, r.nube_item);
    await v.anotar('UPDATE sistema.respaldos SET nube_item = NULL WHERE id = :id', { id: r.id });
  }
  return fallidos ? `No se copiaron ${fallidos} respaldos de la base. ${motivo}` : '';
}

async function copiarArchivos(v: Vuelta, clave: { publica: string; huella: string }): Promise<string> {
  const ya = new Map((await guardados()).map((g) => [g.ruta, g]));
  const nuevos: Archivo[] = [], otraClave: Archivo[] = [], vistos = new Set<string>(), malos: string[] = [], volvieron: string[] = [];
  for await (const a of recorrer((r) => malos.push(r))) {
    vistos.add(a.ruta);
    const g = ya.get(a.ruta);
    if (!g || Number(g.bytes) !== a.bytes || Number(g.modificado) !== a.modificado) nuevos.push(a);
    else if (g.huella !== clave.huella) otraClave.push(a); // se cambió la clave: con la nueva también tienen que abrir
    if (g?.falta_desde) volvieron.push(a.ruta);
  }
  if (volvieron.length) await v.anotar('UPDATE sistema.respaldo_archivos SET falta_desde = NULL, borrado_ok = false WHERE ruta = ANY(:r)', { r: volvieron });
  await v.anotar('UPDATE sistema.respaldo_nube SET total = :t', { t: vistos.size }); // para el «N de M» mientras copia

  // Cada vuelta empieza por otro lado: si unos pocos fallan siempre, no dejan a los demás sin copiar
  const k = Math.floor(Math.random() * nuevos.length), cola = [...nuevos.slice(k), ...nuevos.slice(0, k), ...otraClave];
  let fallidos = malos.length, seguidos = 0, hechos = 0, motivo = malos.length ? 'El servidor no pudo leerlos.' : '', i = 0, cortar = false;
  const copiar = async (a: Archivo) => {
    const tmp = path.join(carpetaRespaldos(), `nube-copia-${randomUUID()}.tmp`);
    try {
      await ensobrar(a, clave.publica, tmp);
      const it = await subir(v.permiso, tmp, nombreEnNube(a.ruta));
      await v.anotar(`INSERT INTO sistema.respaldo_archivos (ruta, bytes, modificado, huella, item, copia_bytes) VALUES (:ruta, :bytes, :modificado, :h, :item, :copia)
        ON CONFLICT (ruta) DO UPDATE SET bytes = excluded.bytes, modificado = excluded.modificado, huella = excluded.huella, item = excluded.item,
          copia_bytes = excluded.copia_bytes, subido_en = now(), falta_desde = NULL, borrado_ok = false`, { ...a, h: clave.huella, item: it.id, copia: it.size });
      hechos++;
      seguidos = 0;
    } catch (e) {
      const x = e as { code?: string; path?: string };
      if (e instanceof Cambio) return; // queda pendiente
      if (x.code === 'ENOENT' && x.path !== tmp) { hechos++; return; } // se borró antes de copiarlo
      motivo = fallo(e);
      fallidos++;
      if (e instanceof ErrorNube && ++seguidos >= FALLOS_SEGUIDOS) throw new ErrorNube('varios', `OneDrive rechazó varios archivos seguidos. ${motivo}`, e.estado);
    } finally {
      await rm(tmp, { force: true }).catch(() => undefined);
    }
  };
  const obrero = async () => { while (!cortar && i < cola.length && v.sigue()) await copiar(cola[i++]!); };
  const r = await Promise.allSettled(Array.from({ length: A_LA_VEZ }, () => obrero().catch((e: unknown) => { cortar = true; throw e; })));
  const mal = r.find((x) => x.status === 'rejected');
  if (mal) throw mal.reason;

  const ilegible = (ruta: string) => malos.some((m) => ruta === m || ruta.startsWith(`${m}/`));
  const perdida = await olvidar(v, [...ya.values()].filter((g) => !vistos.has(g.ruta) && !ilegible(g.ruta)), ya.size);
  const pendientes = cola.length - hechos - (fallidos - malos.length);
  return [perdida, fallidos ? `No se pudieron copiar ${fallidos} archivos. ${motivo}` : '', pendientes ? `Quedan ${pendientes} archivos por copiar: siguen en la próxima hora.` : ''].filter(Boolean).join(' ');
}

/**
 * Un archivo borrado en el servidor conserva su copia 90 días. Si faltan demasiados, no se borra ninguna copia ni se da la
 * vuelta por completa hasta que el superadmin diga que fue a propósito.
 */
async function olvidar(v: Vuelta, faltan: Guardado[], habia: number): Promise<string> {
  const nuevos = faltan.filter((g) => !g.falta_desde).map((g) => g.ruta), sinAceptar = faltan.filter((g) => !g.borrado_ok).length;
  if (nuevos.length) await v.anotar('UPDATE sistema.respaldo_archivos SET falta_desde = now() WHERE ruta = ANY(:r)', { r: nuevos });
  if (esPerdida(sinAceptar, habia)) {
    await avisarPorCorreo('respaldo_faltan_aviso', 'Faltan muchos archivos en el servidor',
      `En el servidor de Ecognia ya no están ${sinAceptar} archivos que antes estaban.\nSus copias siguen en OneDrive y no se van a borrar.\nEntra a Base de datos › Respaldos: si los borraste a propósito, confírmalo ahí; si no, hay que recuperarlos.`);
    return `Ya no están ${sinAceptar} archivos en el servidor. Sus copias siguen en OneDrive.`;
  }
  for (const g of faltan.filter((x) => x.falta_desde && Date.now() - x.falta_desde.getTime() > DIAS_SIN_ORIGINAL * 86_400_000)) {
    v.sigue();
    await borrar(v.permiso, g.item);
    await v.anotar('DELETE FROM sistema.respaldo_archivos WHERE ruta = :r', { r: g.ruta });
  }
  return '';
}

/** Una vez por semana comprueba que las copias siguen en OneDrive y miden lo mismo; la que no, se vuelve a subir. */
async function revisar(v: Vuelta) {
  const base = new Map((await listar(v.permiso, 'base')).map((x) => [x.id, x.size]));
  const resp = await sel<{ id: number; nube_item: string; bytes: number }>('SELECT id, nube_item, bytes FROM sistema.respaldos WHERE nube_item IS NOT NULL AND deleted_at IS NULL');
  const perdidos = resp.filter((r) => base.get(r.nube_item) !== Number(r.bytes)).map((r) => r.id);
  if (perdidos.length) await v.anotar('UPDATE sistema.respaldos SET nube_item = NULL, nube_en = NULL WHERE id = ANY(:ids)', { ids: perdidos });

  const carpetas = new Map<string, Guardado[]>();
  for (const g of await guardados()) {
    const k = path.posix.dirname(nombreEnNube(g.ruta));
    carpetas.set(k, [...(carpetas.get(k) ?? []), g]);
  }
  for (const [k, gs] of carpetas) {
    v.sigue();
    const hay = new Map((await listar(v.permiso, k)).map((x) => [x.id, x.size]));
    const faltan = gs.filter((g) => hay.get(g.item) !== Number(g.copia_bytes)).map((g) => g.ruta);
    if (faltan.length) await v.anotar('DELETE FROM sistema.respaldo_archivos WHERE ruta = ANY(:r)', { r: faltan });
  }
  await v.anotar('UPDATE sistema.respaldo_nube SET revisada_en = now()');
}
