import { randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { Inicio2fa, RespuestaPerfil } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';
import { env } from '@/lib/env';
import { hashPassword } from '@/lib/auth/password';
import { limpiarFallos } from '../acceso/bloqueo';
import { avisarRespaldo, gastarCodigo } from '../acceso/codigo2fa';
import { avisarUsuario } from '../acceso/correo';
import { dosFaRequerido, politica } from '../acceso/politica';
import { segLog, type Peticion } from '../acceso/registro';
import { verificarRespaldo, verificarTotp } from '../acceso/totp';
import { codigoFallido, fallo, verificarActual } from './actual';
import { cifrarSecreto, descifrarSecreto } from '@/lib/auth/secreto2fa';

/**
 * Verificación en dos pasos desde el perfil (iniciar_2fa, confirmar_2fa, desactivar_2fa, regenerar_codigos_respaldo).
 * El secreto pendiente no vive en la sesión PHP: va en un token firmado de 10 minutos; los intentos (máx. 8) se cuentan
 * en el servidor. Los códigos de respaldo se guardan hasheados y se muestran una sola vez.
 */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const clave = () => new TextEncoder().encode(`${env().JWT_ACCESS_SECRET}:setup2fa`);
const MAX_INTENTOS = 8;
const intentos = new Map<string, { n: number; hasta: number }>();

/** TOTP::generarSecreto(20 bytes) en base32. */
function generarSecreto(): string {
  const b = randomBytes(20);
  let bits = '';
  for (const x of b) bits += x.toString(2).padStart(8, '0');
  let s = '';
  for (let i = 0; i + 5 <= bits.length; i += 5) s += B32[Number.parseInt(bits.slice(i, i + 5), 2)];
  return s;
}

/** TOTP::generarCodigosRespaldo(10): «XXXX-XXXX» en hexadecimal mayúscula. */
const generarCodigos = () => Array.from({ length: 10 }, () => `${randomBytes(2).toString('hex')}-${randomBytes(2).toString('hex')}`.toUpperCase());
const hashear = async (c: string[]) => JSON.stringify(await Promise.all(c.map((x) => hashPassword(x))));

/** TOTP::uriConfiguracion(secreto, cuenta, emisor). */
const uri = (secreto: string, cuenta: string, emisor: string) =>
  `otpauth://totp/${encodeURIComponent(`${emisor}:${cuenta}`)}?${new URLSearchParams({ secret: secreto, issuer: emisor, algorithm: 'SHA1', digits: '6', period: '30' })}`;

async function cuenta(uid: number) {
  const u = await uno<{ username: string; rol: string; activo: number }>(
    'SELECT usuario AS username, rol, dosfa_activo::int AS activo FROM seguridad.usuarios WHERE id = :uid', { uid },
  );
  return u ?? null;
}

export async function iniciar2fa(uid: number): Promise<Inicio2fa | { success: false; error: string }> {
  const u = await cuenta(uid);
  if (!u) return { success: false, error: 'No se pudo cargar tu perfil.' };
  if (Number(u.activo) === 1) return { success: false, error: 'La verificación en dos pasos ya está activa. Para cambiar de teléfono, desactívala primero.' };
  const secreto = generarSecreto();
  const token = await new SignJWT({ s: secreto, typ: 'setup2fa' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(uid))
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(clave());
  return { success: true, secreto, uri: uri(secreto, u.username, 'Ecognia'), token };
}

export async function confirmar2fa(uid: number, token: string, codigoCrudo: string, p: Peticion): Promise<RespuestaPerfil> {
  const u = await cuenta(uid);
  if (!u) return { success: false, error: 'No se pudo cargar tu perfil.' };
  if (Number(u.activo) === 1) return { success: false, error: 'La verificación en dos pasos ya está activa.' };
  let secreto = '';
  let jti = '';
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ['HS256'] });
    if (payload.typ === 'setup2fa' && Number(payload.sub) === uid) {
      secreto = String(payload.s ?? '');
      jti = String(payload.jti ?? '');
    }
  } catch {
    /* vencido o alterado */
  }
  const ahora = Date.now();
  for (const [k, v] of intentos) if (v.hasta < ahora) intentos.delete(k);
  const n = (intentos.get(jti)?.n ?? 0) + 1;
  if (jti) intentos.set(jti, { n, hasta: ahora + 11 * 60_000 });
  if (!secreto || n > MAX_INTENTOS) return { success: false, error: 'La configuración expiró. Vuelve a empezar.' };
  if (!(await verificarTotp(uid, secreto, codigoCrudo))) {
    return { success: false, error: 'Código incorrecto. Verifica que la hora de tu teléfono sea automática e inténtalo de nuevo.' };
  }
  const codigos = generarCodigos();
  try {
    await ej('UPDATE seguridad.usuarios SET dosfa_secreto = :s, dosfa_activo = true, dosfa_respaldo = :c::jsonb WHERE id = :uid', { s: cifrarSecreto(secreto), c: await hashear(codigos), uid });
  } catch {
    return { success: false, error: 'No se pudo activar la verificación en dos pasos.' };
  }
  intentos.set(jti, { n: MAX_INTENTOS + 1, hasta: ahora + 11 * 60_000 }); // el token ya no sirve
  // El código de confirmación (ni el siguiente) sirve luego para entrar, como en el CRM
  await ej('UPDATE seguridad.usuarios SET dosfa_ultimo_paso = :paso WHERE id = :uid', { paso: Math.floor(ahora / 1000 / 30) + 1, uid });
  await segLog('activar_2fa', 'Activó la verificación en dos pasos', uid, p);
  await avisarUsuario(uid, 'Activaste la verificación en dos pasos', 'Verificación en dos pasos activada', ['Desde ahora, además de tu contraseña, se te pedirá un código de tu app autenticadora.'], p);
  return { success: true, mensaje: 'Verificación en dos pasos activada.', codigos };
}

/**
 * N2-09 (auditoría de seguridad): con la contraseña no basta para quitar los dos pasos ni para sacar códigos de respaldo nuevos;
 * hace falta también el código de la app o uno de respaldo. Un código malo cuenta como un intento fallido de entrar.
 */
async function verificarAmbos(uid: number, pwd: string, codigo: string, p: Peticion): Promise<RespuestaPerfil | null> {
  const v = await verificarActual(uid, pwd, p);
  if (v !== 'ok') return fallo(v, 'Contraseña incorrecta.');
  const u = await uno<{ s: string | null; r: string | null }>('SELECT dosfa_secreto AS s, dosfa_respaldo::text AS r FROM seguridad.usuarios WHERE id = :uid', { uid });
  if (await verificarTotp(uid, descifrarSecreto(u?.s ?? ''), codigo)) return null;
  if (codigo.trim() && u?.r && (await verificarRespaldo(codigo, u.r)) !== null) return null;
  return fallo(await codigoFallido(uid, p), 'Código incorrecto. Si lo acabas de usar para entrar, espera al siguiente.');
}

/** El código que pide un módulo delicado a quien entró sin él (equipo de confianza) o lo puso hace más de 12 horas. */
export async function verificarCodigo(uid: number, codigo: string, p: Peticion): Promise<RespuestaPerfil> {
  const u = await uno<{ activo: boolean; s: string | null; r: string | null }>('SELECT dosfa_activo AS activo, dosfa_secreto AS s, dosfa_respaldo::text AS r FROM seguridad.usuarios WHERE id = :uid', { uid });
  if (!u?.activo) return { success: false, error: 'La verificación en dos pasos no está activa.' };
  const usado = await gastarCodigo(uid, u.s, u.r, codigo);
  if (!usado) return fallo(await codigoFallido(uid, p), 'Código incorrecto. Si lo acabas de usar para entrar, espera al siguiente.');
  await limpiarFallos(uid);
  if (usado === 'respaldo') await avisarRespaldo(uid, p, 'Se abrió un módulo delicado en tu cuenta');
  return { success: true, mensaje: 'Listo, ya puedes seguir.' };
}

export async function desactivar2fa(uid: number, pwd: string, codigo: string, p: Peticion): Promise<RespuestaPerfil> {
  const u = await cuenta(uid);
  if (!u) return { success: false, error: 'No se pudo cargar tu perfil.' };
  if (Number(u.activo) !== 1) return { success: false, error: 'La verificación en dos pasos no está activa.' };
  if (dosFaRequerido(await politica(), u.rol)) return { success: false, error: 'La política de seguridad de la organización exige la verificación en dos pasos para tu rol.' };
  const mal = await verificarAmbos(uid, pwd, codigo, p);
  if (mal) return mal;
  await ej('UPDATE seguridad.usuarios SET dosfa_secreto = NULL, dosfa_activo = false, dosfa_respaldo = NULL WHERE id = :uid', { uid });
  await ej('DELETE FROM seguridad.dispositivos_confianza WHERE usuario_id = :uid', { uid });
  await segLog('desactivar_2fa', 'Desactivó la verificación en dos pasos', uid, p);
  await avisarUsuario(uid, 'Se desactivó la verificación en dos pasos', 'Verificación en dos pasos desactivada', ['Tu cuenta vuelve a pedir solo la contraseña. Te recomendamos activarla de nuevo.'], p);
  return { success: true, mensaje: 'Verificación en dos pasos desactivada.' };
}

export async function regenerarCodigos(uid: number, pwd: string, codigo: string, p: Peticion): Promise<RespuestaPerfil> {
  const u = await cuenta(uid);
  if (!u || Number(u.activo) !== 1) return { success: false, error: 'La verificación en dos pasos no está activa.' };
  const mal = await verificarAmbos(uid, pwd, codigo, p);
  if (mal) return mal;
  const codigos = generarCodigos();
  await ej('UPDATE seguridad.usuarios SET dosfa_respaldo = :c::jsonb WHERE id = :uid', { c: await hashear(codigos), uid });
  await segLog('regenerar_codigos_2fa', 'Regeneró sus códigos de respaldo de 2FA', uid, p);
  return { success: true, mensaje: 'Códigos de respaldo regenerados. Los anteriores ya no funcionan.', codigos };
}
