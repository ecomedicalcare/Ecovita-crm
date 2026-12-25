import type { RespuestaPerfil } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';
import { enviarCorreo, urlApp } from '../acceso/correo';
import type { Peticion } from '../acceso/registro';
import { logUsuario } from '../perfil/registro';
import { asignarPorRol } from './permisos';

/**
 * Solicitudes del registro público = aprobarSolicitud / rechazarSolicitud de funciones-usuarios.php. Solo las que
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
  const u = await uno<Sol & Record<string, unknown>>(
    'SELECT nombre, email, origen, aprobado_en, email_verificado_en FROM seguridad.usuarios WHERE id = :uid AND deleted_at IS NULL',
    { uid },
  );
  return u && u.origen === 'registro' && !u.aprobado_en ? u : null;
}

export async function aprobar(yo: number, uid: number, rol: string, p: Peticion): Promise<RespuestaPerfil> {
  if (!['admin', 'editor', 'visor'].includes(rol)) return { success: false, error: 'Rol no válido.' };
  const u = await solicitud(uid);
  if (!u) return { success: false, error: 'La solicitud ya no está pendiente.' };
  if (!u.email_verificado_en) return { success: false, error: 'Esta persona todavía no confirmó su correo.' };
  await ej('UPDATE seguridad.usuarios SET activo = true, rol = :rol, aprobado_en = now(), aprobado_por = :yo, actualizado_por = :yo WHERE id = :uid', { rol, yo, uid });
  await asignarPorRol(uid, rol);
  const rl = ROLES_INFO[rol]?.[0] ?? rol;
  await logUsuario(yo, 'aprobar_solicitud', `Aprobó la solicitud de acceso de ${u.nombre ?? u.email} como «${rl}»`, uid, p);
  await enviarCorreo(u.email, u.nombre ?? '', 'Tu acceso fue aprobado', '¡Bienvenido a Ecognia!', [
    'Tu solicitud de acceso fue aprobada. Ya puedes iniciar sesión con el usuario y la contraseña que elegiste.',
    `Rol asignado: ${rl}.`,
  ], { texto: 'Iniciar sesión', url: urlApp('login') }, 'Te recomendamos activar la verificación en dos pasos en tu perfil.');
  return { success: true, mensaje: 'Solicitud aprobada. Le avisamos por correo.' };
}

/** Rechaza y borra la solicitud (sus permisos y enlaces también); opcionalmente le avisa por correo. */
export async function rechazar(yo: number, uid: number, avisar: boolean, p: Peticion): Promise<RespuestaPerfil> {
  const u = await solicitud(uid);
  if (!u) return { success: false, error: 'La solicitud ya no está pendiente.' };
  // Sus permisos y enlaces se borran con la cuenta (ON DELETE CASCADE)
  await ej("DELETE FROM seguridad.usuarios WHERE id = :uid AND origen = 'registro' AND aprobado_en IS NULL", { uid });
  await logUsuario(yo, 'rechazar_solicitud', `Rechazó la solicitud de acceso de ${u.nombre ?? ''} (${u.email})`, uid, p);
  if (avisar && u.email_verificado_en) {
    await enviarCorreo(u.email, u.nombre ?? '', 'Sobre tu solicitud de acceso', 'Solicitud de acceso', [
      'Revisamos tu solicitud de acceso a Ecognia y en este momento no fue aprobada.',
      'Si crees que se trata de un error, comunícate con la administración del centro.',
    ]);
  }
  return { success: true, mensaje: 'Solicitud rechazada.' };
}
