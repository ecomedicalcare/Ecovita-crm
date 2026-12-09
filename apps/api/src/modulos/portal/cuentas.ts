import type { DatosPortalUsuario, PortalUsuario } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { cerrarSesionesPortal, enviarEnlacePortal } from './sesion';

/**
 * Cuentas del portal desde la ficha de la empresa (empresas-7): agregar, enviar el enlace, desactivar o activar y quitar.
 * Un correo tiene una sola cuenta en todo el portal (con el correo se pide el enlace).
 */
const ESTA = 'id = :id AND empresa_id = :e AND deleted_at IS NULL';

export const cuentasPortal = (empresa: number) => sel<PortalUsuario>(`SELECT id::int, nombre, correo, activo,
    to_char(ultimo_acceso AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS ultimo_acceso,
    to_char(creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS creado_en
  FROM ocupacional.portal_usuarios WHERE empresa_id = :e AND deleted_at IS NULL ORDER BY activo DESC, nombre`, { e: empresa });

export async function agregarCuenta(uid: number, empresa: number, d: DatosPortalUsuario, p: Peticion) {
  if (await uno('SELECT 1 FROM ocupacional.portal_usuarios WHERE lower(correo) = :c AND deleted_at IS NULL', { c: d.correo })) {
    throw new HttpError(409, 'Ese correo ya tiene acceso al portal (de esta u otra empresa).', 'correo');
  }
  const r = await uno<{ id: number }>(`INSERT INTO ocupacional.portal_usuarios (empresa_id, nombre, correo, creado_por) VALUES (:e, :n, :c, :u) RETURNING id::int`,
    { e: empresa, n: d.nombre, c: d.correo, u: uid });
  await registrarLog(uid, 'portal_cuenta', 'empresas', `Dio acceso al portal a ${d.nombre} (${d.correo})`, p, { referencia: empresa });
  const enviado = await enviarEnlacePortal(r!.id, p.ip);
  return { ok: true, enviado, mensaje: enviado ? `Listo. Le enviamos a ${d.correo} el enlace para entrar.` : 'La cuenta quedó creada, pero el correo no salió: revisa el correo de la clínica en Configuraciones.' };
}

export async function enlaceCuenta(uid: number, empresa: number, id: number, p: Peticion) {
  const c = await uno<{ correo: string; activo: boolean }>(`SELECT correo, activo FROM ocupacional.portal_usuarios WHERE ${ESTA}`, { id, e: empresa });
  if (!c) throw new HttpError(404, 'Esa cuenta no existe.', 'no_encontrado');
  if (!c.activo) throw new HttpError(422, 'La cuenta está desactivada: actívala antes de enviar el enlace.', 'inactiva');
  if (!(await enviarEnlacePortal(id, p.ip))) throw new HttpError(422, 'El correo no salió: revisa el correo de la clínica en Configuraciones.', 'sin_correo');
  await registrarLog(uid, 'portal_enlace', 'empresas', `Envió el enlace del portal a ${c.correo}`, p, { referencia: empresa });
  return { ok: true, mensaje: `Enviamos el enlace a ${c.correo}.` };
}

export async function activarCuenta(uid: number, empresa: number, id: number, activo: boolean, p: Peticion) {
  if (!(await ej(`UPDATE ocupacional.portal_usuarios SET activo = :a WHERE ${ESTA}`, { a: activo, id, e: empresa }))) throw new HttpError(404, 'Esa cuenta no existe.', 'no_encontrado');
  if (!activo) await cerrarSesionesPortal(id);
  await registrarLog(uid, activo ? 'portal_activar' : 'portal_desactivar', 'empresas', `${activo ? 'Activó' : 'Desactivó'} una cuenta del portal (#${id})`, p, { referencia: empresa });
  return { ok: true };
}

export async function quitarCuenta(uid: number, empresa: number, id: number, p: Peticion) {
  if (!(await ej(`UPDATE ocupacional.portal_usuarios SET deleted_at = now(), activo = false WHERE ${ESTA}`, { id, e: empresa }))) throw new HttpError(404, 'Esa cuenta no existe.', 'no_encontrado');
  await cerrarSesionesPortal(id);
  await registrarLog(uid, 'portal_quitar', 'empresas', `Quitó una cuenta del portal (#${id})`, p, { referencia: empresa });
  return { ok: true };
}
