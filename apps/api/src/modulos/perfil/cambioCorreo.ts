import { createHash } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { claveDe, clavesDe } from '@/lib/claves';
import { permitir } from '@/lib/limites';
import { ej, num, uno } from '@/lib/pg';
import { enviarCorreo, urlApp } from '../acceso/correo';
import { politica } from '../acceso/politica';
import { segLog, type Peticion } from '../acceso/registro';

/**
 * N4-12 (auditoría de seguridad): el correo nuevo empieza a valer cuando se abre el enlace que le llega, así un error al
 * escribirlo no deja la cuenta sin recuperación. El enlace va firmado y dura 24 horas; lleva una huella del correo y de la
 * contraseña de ese momento: al usarlo, o si se cambia cualquiera de los dos, deja de servir. No se guarda en la base.
 */
interface Cuenta { id: number; email: string; nombre: string | null; usuario: string; password_hash: string | null }
const cuenta = (uid: number) =>
  uno<Cuenta>('SELECT id, email, nombre, usuario, password_hash FROM seguridad.usuarios WHERE id = :uid AND activo AND deleted_at IS NULL', { uid });
const huella = (c: Cuenta) => createHash('sha256').update(`${c.email}\n${c.password_hash ?? ''}`).digest('base64url');
const ocupado = (email: string, uid: number) => num('SELECT count(*) FROM seguridad.usuarios WHERE lower(email) = lower(:email) AND id <> :uid', { email, uid });
const AUDIENCIA = 'ecognia-cambio-correo';

const fechaRd = () =>
  new Intl.DateTimeFormat('es-DO', { timeZone: 'America/Santo_Domingo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date());

/** Manda el enlace al correo nuevo y avisa al de siempre. Devuelve el error para la persona, o null si salió. */
export async function pedirCambio(uid: number, nuevo: string, p: Peticion): Promise<string | null> {
  const c = await cuenta(uid);
  if (!c) return 'No se pudo cargar tu perfil.';
  if (!(await permitir(`cambio_correo:${uid}`, 5, 3600))) return 'Pediste cambiar tu correo varias veces. Espera una hora e inténtalo de nuevo.';
  const t = await new SignJWT({ nuevo, h: huella(c) }).setProtectedHeader({ alg: 'HS256' }).setSubject(String(uid)).setAudience(AUDIENCIA)
    .setIssuedAt().setExpirationTime('24h').sign(claveDe('cambio-correo'));
  const salio = await enviarCorreo(nuevo, c.nombre ?? '', 'Confirma tu correo nuevo', 'Confirma tu correo nuevo', [
    'Pediste usar este correo en tu cuenta de Ecognia. Confírmalo con el botón (vence en 24 horas).',
    'Mientras no lo confirmes, tu cuenta sigue con el correo anterior.',
  ], { texto: 'Confirmar mi correo', url: urlApp(`verificar-correo?t=${t}`) }, 'Si no lo pediste, ignora este correo.');
  if (!salio) return 'No se pudo enviar el enlace a tu correo nuevo, así que tu correo no cambió. Inténtalo más tarde o pídele el cambio al superadministrador.';
  await segLog('pedir_cambio_correo', 'Pidió cambiar su correo', uid, p);
  if ((await politica()).avisarCambios) {
    await enviarCorreo(c.email, c.nombre ?? '', 'Pidieron cambiar el correo de tu cuenta', 'Cambio de correo pedido', [
      `Se pidió cambiar el correo de tu cuenta de Ecognia a ${nuevo}. Cambiará cuando se confirme desde allí.`,
      `Fecha: ${fechaRd()} · Desde la red ${p.ip}.`,
      'Si no fuiste tú, cambia tu contraseña ahora: el enlace deja de servir. Avisa también al administrador del sistema.',
    ]);
  }
  return null;
}

async function abrir(t: string): Promise<{ c: Cuenta; nuevo: string } | null> {
  for (const k of clavesDe('cambio-correo')) {
    const r = await jwtVerify(t, k, { audience: AUDIENCIA, algorithms: ['HS256'] }).catch(() => null);
    if (!r) continue;
    const c = await cuenta(Number(r.payload.sub) || 0), nuevo = String(r.payload.nuevo ?? '');
    return c && nuevo && r.payload.h === huella(c) ? { c, nuevo } : null;
  }
  return null;
}

/** Los enlaces de «Solicitar acceso» son 64 letras y números; estos llevan puntos. */
export const esCambio = (t: string) => t.includes('.');

export async function datosCambio(t: string) {
  const x = await abrir(t);
  return x ? { email: x.nuevo, nombre: (x.c.nombre ?? '').trim() || x.c.usuario, cambio: true as const } : null;
}

export async function confirmarCambio(t: string, p: Peticion): Promise<boolean> {
  const x = await abrir(t);
  if (!x || (await ocupado(x.nuevo, x.c.id))) return false;
  // El correo y la contraseña de antes van en la condición: dos clics a la vez, o un cambio en medio, no lo aplican dos veces
  const n = await ej(`UPDATE seguridad.usuarios SET email = :nuevo, email_verificado_en = now(), actualizado_por = :uid
    WHERE id = :uid AND email = :antes AND password_hash IS NOT DISTINCT FROM :hash`, { nuevo: x.nuevo, uid: x.c.id, antes: x.c.email, hash: x.c.password_hash }).catch(() => 0);
  if (!n) return false;
  await segLog('cambiar_correo', 'Confirmó su correo nuevo', x.c.id, p);
  if ((await politica()).avisarCambios) {
    await enviarCorreo(x.c.email, x.c.nombre ?? '', 'Se cambió el correo de tu cuenta', 'Correo de la cuenta actualizado', [
      `Se cambió el correo de tu cuenta de Ecognia a ${x.nuevo}. Desde ahora los avisos y enlaces llegarán allí.`,
      `Fecha: ${fechaRd()} · Desde la red ${p.ip}.`,
      'Si no fuiste tú, avisa de inmediato al administrador del sistema.',
    ]);
  }
  return true;
}
