import { QueryTypes } from 'sequelize';
import type { RespuestaPerfil } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import { columnaExiste } from '../acceso/columnas';
import { enviarCorreo, urlApp } from '../acceso/correo';
import type { Peticion } from '../acceso/registro';
import { logUsuario } from '../perfil/registro';
import { asignarPorRol } from './permisos';

/**
 * Solicitudes del registro público = aprobarSolicitud() / rechazarSolicitud() de funciones-usuarios.php. Solo las que
 * siguen pendientes (origen «registro», sin aprobar); aprobar exige que la persona ya haya confirmado su correo.
 */
interface Sol {
  nombre: string | null;
  email: string;
  origen: string | null;
  aprobado_en: Date | null;
  email_verificado_en: Date | null;
}
async function solicitud(uid: number): Promise<Sol | null> {
  if (!(await columnaExiste('admin_users', 'origen'))) return null;
  const [u] = await sequelize().query<Sol>(
    'SELECT nombre_completo AS nombre, email, origen, aprobado_en, email_verificado_en FROM admin_users WHERE id = :uid',
    { type: QueryTypes.SELECT, replacements: { uid } },
  );
  return u && u.origen === 'registro' && !u.aprobado_en ? u : null;
}

export async function aprobar(yo: number, uid: number, rol: string, p: Peticion): Promise<RespuestaPerfil> {
  if (!['admin', 'editor', 'visor'].includes(rol)) return { success: false, error: 'Rol no válido.' };
  const u = await solicitud(uid);
  if (!u) return { success: false, error: 'La solicitud ya no está pendiente.' };
  if (!u.email_verificado_en) return { success: false, error: 'Esta persona todavía no confirmó su correo.' };
  const extra = (await Promise.all(['aprobado_por', 'modificado_por'].map(async (c) => ((await columnaExiste('admin_users', c)) ? `, ${c} = :yo` : '')))).join('');
  await sequelize().query(
    `UPDATE admin_users SET is_active = 1, rol = :rol, aprobado_en = NOW()${extra} WHERE id = :uid`,
    { replacements: { rol, yo, uid } },
  );
  await asignarPorRol(uid, rol);
  const rl = ROLES_INFO[rol]?.[0] ?? rol;
  await logUsuario(yo, 'aprobar_solicitud', `Aprobó la solicitud de acceso de ${u.nombre ?? u.email} como «${rl}»`, uid, p);
  await enviarCorreo(u.email, u.nombre ?? '', 'Tu acceso fue aprobado', '¡Bienvenido al CRM!', [
    'Tu solicitud de acceso fue aprobada. Ya puedes iniciar sesión con el usuario y la contraseña que elegiste.',
    `Rol asignado: ${rl}.`,
  ], { texto: 'Iniciar sesión', url: urlApp('login') }, 'Te recomendamos activar la verificación en dos pasos en tu perfil.');
  return { success: true, mensaje: 'Solicitud aprobada. Le avisamos por correo.' };
}

/** Rechaza y borra la solicitud (sus permisos y enlaces también); opcionalmente le avisa por correo. */
export async function rechazar(yo: number, uid: number, avisar: boolean, p: Peticion): Promise<RespuestaPerfil> {
  const u = await solicitud(uid);
  if (!u) return { success: false, error: 'La solicitud ya no está pendiente.' };
  for (const sql of ['DELETE FROM permisos WHERE admin_user_id = :uid', 'DELETE FROM auth_tokens WHERE admin_user_id = :uid', 'DELETE FROM admin_users WHERE id = :uid AND aprobado_en IS NULL']) {
    await sequelize().query(sql, { replacements: { uid } }).catch(() => undefined); // tabla ausente
  }
  await logUsuario(yo, 'rechazar_solicitud', `Rechazó la solicitud de acceso de ${u.nombre ?? ''} (${u.email})`, uid, p);
  if (avisar && u.email_verificado_en) {
    await enviarCorreo(u.email, u.nombre ?? '', 'Sobre tu solicitud de acceso', 'Solicitud de acceso', [
      'Revisamos tu solicitud de acceso al CRM y en este momento no fue aprobada.',
      'Si crees que se trata de un error, comunícate con la administración del centro.',
    ]);
  }
  return { success: true, mensaje: 'Solicitud rechazada.' };
}
