import { guardarArchivo, leerArchivo, responderArchivo } from '@/lib/archivos';
import { HttpError } from '@/lib/http';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigirEditar, idDe, type Quien } from './comun';

/**
 * Expediente privado del empleado (nom-1, plan §0.6): contrato, cédula, títulos, certificados y amonestaciones. Los
 * archivos van a la carpeta privada (lib/archivos), se sirven solo por la API con permiso y cada vista queda en la
 * bitácora. PDF, PNG, JPG o WEBP de hasta 5 MB.
 */
const M = 'nomina';
const MAX = 5 * 1024 * 1024;
const TIPOS = new Set(['contrato', 'cedula', 'titulo', 'certificado', 'amonestacion', 'otro']);

export async function subirDocumento(q: Quien, i: { empleado_id?: unknown; tipo?: unknown; nombre?: unknown; b64?: unknown }, p: Peticion) {
  exigirEditar(q);
  const empleado = idDe(i.empleado_id, 'empleado_id'), tipo = String(i.tipo ?? '');
  if (!TIPOS.has(tipo)) throw new HttpError(400, 'Elige el tipo de documento.', 'tipo');
  const nombre = String(i.nombre ?? '').trim().slice(0, 120) || 'Documento';
  const b64 = String(i.b64 ?? '');
  if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > Math.ceil(MAX / 3) * 4) throw new HttpError(413, 'El archivo pasa de 5 MB.', 'archivo');
  if (!(await uno(`SELECT 1 FROM nomina.empleados WHERE id = :e AND deleted_at IS NULL`, { e: empleado })))
    throw new HttpError(404, 'Ese empleado ya no existe: actualiza la lista.', 'no_encontrado');
  const b = Buffer.from(b64, 'base64');
  const g = await guardarArchivo('nomina/empleados', b, { maxBytes: MAX });
  const r = (await uno<{ id: number }>(`INSERT INTO nomina.documentos (empleado_id, tipo, nombre, ruta, ext, bytes, subido_por)
    VALUES (:e, :t, :n, :r, :x, :b, :uid) RETURNING id::int`, { e: empleado, t: tipo, n: nombre, r: g.ruta, x: g.ext, b: b.length, uid: q.uid }))!;
  await registrarLog(q.uid, 'documento', M, `Documento «${nombre}» subido`, p, { referencia: empleado });
  return { id: r.id, mensaje: 'Documento guardado.' };
}

/** Ver o descargar: solo por aquí, con permiso de ver nómina, y queda en la bitácora. */
export async function verDocumento(q: Quien, id: number, descargar: boolean, p: Peticion): Promise<Response> {
  const d = await uno<{ empleado_id: number; nombre: string; ruta: string; ext: string }>(`SELECT d.empleado_id::int, d.nombre, d.ruta, d.ext
    FROM nomina.documentos d JOIN nomina.empleados e ON e.id = d.empleado_id AND e.deleted_at IS NULL
    WHERE d.id = :id AND d.deleted_at IS NULL`, { id });
  if (!d) throw new HttpError(404, 'Ese documento ya no existe: actualiza la lista.', 'no_encontrado');
  const b = await leerArchivo(d.ruta);
  await registrarLog(q.uid, descargar ? 'exportar' : 'ver', M, `Documento «${d.nombre}» ${descargar ? 'descargado' : 'abierto'}`, p, { referencia: d.empleado_id, estricto: true });
  return responderArchivo(b, d.ext, `${d.nombre}.${d.ext}`, descargar);
}

export async function quitarDocumento(q: Quien, i: { id?: unknown }, p: Peticion) {
  exigirEditar(q);
  const id = idDe(i.id);
  const r = await uno<{ nombre: string; empleado_id: number }>(`UPDATE nomina.documentos SET deleted_at = now(), deleted_by = :uid
    WHERE id = :id AND deleted_at IS NULL RETURNING nombre, empleado_id::int`, { id, uid: q.uid });
  if (!r) throw new HttpError(404, 'Ese documento ya no existe: actualiza la lista.', 'no_encontrado');
  await registrarLog(q.uid, 'quitar', M, `Documento «${r.nombre}» quitado`, p, { referencia: r.empleado_id });
  return { mensaje: 'Documento quitado.' };
}
