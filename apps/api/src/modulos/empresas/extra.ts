import { HttpError } from '@/lib/http';
import { guardarArchivo, leerArchivo, TIPOS } from '@/lib/archivos';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigir, permisosEmp, type Quien } from './acceso';

/**
 * empresas-2: el logo de la empresa (subido a Ecognia) y la papelera de empresas con «Restaurar» (el CRM solo las
 * restauraba desde la papelera general, que aún no está migrada). Los dos, solo el superadmin, como crear y editar.
 *
 * El logo se guarda en la carpeta privada (`empresas/logos`) y la columna lleva «ecognia:<ruta>»; los del CRM siguen
 * siendo su ruta y se muestran desde el CRM mientras convivan. La lista y la ficha lo entregan incrustado (data URI):
 * el navegador lo achica a 256 px antes de subirlo, así pesa poco.
 */
const PREFIJO = 'ecognia:';

/** El logo listo para la pantalla: data URI si está en Ecognia, la ruta del CRM si no. */
export async function logoPara(logo: string | null): Promise<string | null> {
  if (!logo) return null;
  if (!logo.startsWith(PREFIJO)) return logo;
  const ruta = logo.slice(PREFIJO.length), ext = ruta.split('.').pop() ?? 'png';
  try { return `data:${TIPOS[ext] ?? 'image/png'};base64,${(await leerArchivo(ruta)).toString('base64')}`; } catch { return null; }
}

export async function subirLogo(q: Quien, id: number, c: { b64?: unknown } | null, p: Peticion) {
  exigir(permisosEmp(q).editar, 'Solo el superadministrador cambia el logo de una empresa.');
  const b64 = String(c?.b64 ?? '');
  if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > 2_000_000) throw new HttpError(400, 'Imagen no válida (PNG, JPG o WEBP de menos de 1,5 MB).', 'logo');
  const b = Buffer.from(b64, 'base64');
  const g = await guardarArchivo('empresas/logos', b);
  if (g.ext === 'pdf') throw new HttpError(415, 'El logo debe ser una imagen (PNG, JPG o WEBP).', 'logo');
  const r = await uno<{ nombre: string }>(`UPDATE ocupacional.empresas SET logo = :l WHERE id = :id AND deleted_at IS NULL RETURNING nombre`, { l: PREFIJO + g.ruta, id });
  if (!r) throw new HttpError(404, 'Empresa no encontrada.', 'no_encontrado');
  await registrarLog(q.uid, 'logo', 'empresas', `Logo de «${r.nombre}» actualizado`, p, { referencia: id });
  return { logo: await logoPara(PREFIJO + g.ruta), mensaje: 'Logo actualizado.' };
}

export async function quitarLogo(q: Quien, id: number, p: Peticion) {
  exigir(permisosEmp(q).editar, 'Solo el superadministrador cambia el logo de una empresa.');
  const r = await uno<{ nombre: string }>(`UPDATE ocupacional.empresas SET logo = NULL WHERE id = :id AND deleted_at IS NULL RETURNING nombre`, { id });
  if (!r) throw new HttpError(404, 'Empresa no encontrada.', 'no_encontrado');
  await registrarLog(q.uid, 'logo', 'empresas', `Logo de «${r.nombre}» quitado`, p, { referencia: id });
  return { mensaje: 'Logo quitado.' };
}

/** Empresas en la papelera: cuándo, quién y por qué. */
export async function papeleraEmp(q: Quien) {
  exigir(permisosEmp(q).eliminar, 'Solo el superadministrador ve la papelera de empresas.');
  return sel(`SELECT e.id::int, e.nombre, coalesce(e.rnc, '') AS rnc, coalesce(e.motivo_borrado, '') AS motivo,
      to_char(e.deleted_at AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = e.deleted_by), '') AS por
    FROM ocupacional.empresas e WHERE e.deleted_at IS NOT NULL ORDER BY e.deleted_at DESC LIMIT 200`);
}

export async function restaurarEmp(q: Quien, ids: unknown, p: Peticion) {
  exigir(permisosEmp(q).eliminar, 'Solo el superadministrador restaura empresas.');
  const lista = (Array.isArray(ids) ? ids : []).map(Number).filter((x) => Number.isInteger(x) && x > 0).slice(0, 200);
  if (!lista.length) throw new HttpError(400, 'No se eligió ninguna empresa.', 'sin_ids');
  const r = await devolverEmpresas(q, lista, p);
  return { restauradas: r.length, mensaje: r.length === 1 ? `«${r[0]!.nombre}» restaurada.` : `${r.length} empresas restauradas.` };
}
/** Sin revisar permisos: los revisa quien llama (esta papelera o la general, pap-2). */
export async function devolverEmpresas(q: Quien, ids: number[], p: Peticion) {
  const r = await sel<{ id: number; nombre: string }>(`UPDATE ocupacional.empresas SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL, archivado_en = NULL
    WHERE id = ANY(:ids::bigint[]) AND deleted_at IS NOT NULL RETURNING id::int, nombre`, { ids });
  if (r.length) await registrarLog(q.uid, 'restaurar', 'empresas', `${r.length} empresa(s) restaurada(s): ${r.map((x) => x.nombre).join(', ')}`, p);
  return r;
}
