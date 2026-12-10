import { ej, sel } from '@/lib/pg';
import { enviarCorreo, urlApp } from './correo';
import { politica } from './politica';
import { segLog, type Peticion } from './registro';
import { buscarToken, consumirToken } from './tokens';

/**
 * Confirmar el correo de «Solicitar acceso» = verificar-correo.php: enlace de un solo uso (24 h); al confirmarlo se
 * anota la fecha y, si la política lo pide, se avisa a todos los superadministradores activos para que la aprueben.
 */
export async function datosVerificacion(t: string) {
  const tok = await buscarToken(t, 'verificar');
  return tok ? { email: tok.email, nombre: (tok.nombre_completo ?? '').trim() || tok.username } : null;
}

export async function confirmarCorreo(t: string, p: Peticion): Promise<boolean> {
  const tok = await buscarToken(t, 'verificar');
  if (!tok || !(await consumirToken(tok.token_id))) return false;
  await ej('UPDATE seguridad.usuarios SET email_verificado_en = now() WHERE id = :uid AND email_verificado_en IS NULL', { uid: tok.id });
  await segLog('verificar_correo', 'Confirmó su correo (solicitud de acceso)', tok.id, p);
  if ((await politica()).avisarRegistro) {
    try {
      const admins = await sel<{ email: string; nombre: string }>(
        "SELECT email, nombre FROM seguridad.usuarios WHERE rol = 'superadmin' AND activo AND deleted_at IS NULL",
      );
      for (const a of admins) {
        await enviarCorreo(a.email, a.nombre ?? '', 'Nueva solicitud de acceso a Ecognia', 'Nueva solicitud de acceso', [
          `${(tok.nombre_completo ?? '').trim() || tok.username} (${tok.email}) pidió acceso a Ecognia y ya confirmó su correo.`,
          'Revisa la solicitud, elige su rol y apruébala o recházala.',
        ], { texto: 'Revisar solicitudes', url: urlApp('usuarios?tab=solicitudes') });
      }
    } catch {
      /* sin destinatarios */
    }
  }
  return true;
}
