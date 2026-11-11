import { randomBytes, randomUUID } from 'node:crypto';
import { QueryTypes } from 'sequelize';
import { SignJWT, jwtVerify } from 'jose';
import type { Inicio2fa, RespuestaPerfil } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import { env } from '@/lib/env';
import { hashPassword } from '@/lib/auth/password';
import { columnaExiste } from '../acceso/columnas';
import { avisarUsuario } from '../acceso/correo';
import { dosFaRequerido, politica } from '../acceso/politica';
import { segLog, type Peticion } from '../acceso/registro';
import { verificarTotp } from '../acceso/totp';
import { fallo, verificarActual } from './actual';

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
  const [u] = await sequelize().query<{ username: string; rol: string; activo: number }>(
    'SELECT username, rol, two_factor_enabled AS activo FROM admin_users WHERE id = :uid',
    { type: QueryTypes.SELECT, replacements: { uid } },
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
    await sequelize().query(
      'UPDATE admin_users SET two_factor_secret = :s, two_factor_enabled = 1, two_factor_backup_codes = :c WHERE id = :uid',
      { replacements: { s: secreto, c: await hashear(codigos), uid } },
    );
  } catch {
    return { success: false, error: 'No se pudo activar la verificación en dos pasos.' };
  }
  intentos.set(jti, { n: MAX_INTENTOS + 1, hasta: ahora + 11 * 60_000 }); // el token ya no sirve
  // El código de confirmación (ni el siguiente) sirve luego para entrar, como en el CRM
  if (await columnaExiste('admin_users', 'two_factor_ultimo_paso')) {
    await sequelize().query('UPDATE admin_users SET two_factor_ultimo_paso = :paso WHERE id = :uid', {
      replacements: { paso: Math.floor(ahora / 1000 / 30) + 1, uid },
    });
  }
  await segLog('activar_2fa', 'Activó la verificación en dos pasos', uid, p);
  await avisarUsuario(uid, 'Activaste la verificación en dos pasos', 'Verificación en dos pasos activada', ['Desde ahora, además de tu contraseña, se te pedirá un código de tu app autenticadora.'], p);
  return { success: true, mensaje: 'Verificación en dos pasos activada.', codigos };
}

export async function desactivar2fa(uid: number, pwd: string, p: Peticion): Promise<RespuestaPerfil> {
  const u = await cuenta(uid);
  if (!u) return { success: false, error: 'No se pudo cargar tu perfil.' };
  if (dosFaRequerido(await politica(), u.rol)) return { success: false, error: 'La política de seguridad de la organización exige la verificación en dos pasos para tu rol.' };
  const v = await verificarActual(uid, pwd, p);
  if (v !== 'ok') return fallo(v, 'Contraseña incorrecta.');
  await sequelize().query('UPDATE admin_users SET two_factor_secret = NULL, two_factor_enabled = 0, two_factor_backup_codes = NULL WHERE id = :uid', { replacements: { uid } });
  try {
    await sequelize().query('DELETE FROM dispositivos_confianza WHERE admin_user_id = :uid', { replacements: { uid } });
  } catch {
    /* tabla ausente */
  }
  await segLog('desactivar_2fa', 'Desactivó la verificación en dos pasos', uid, p);
  await avisarUsuario(uid, 'Se desactivó la verificación en dos pasos', 'Verificación en dos pasos desactivada', ['Tu cuenta vuelve a pedir solo la contraseña. Te recomendamos activarla de nuevo.'], p);
  return { success: true, mensaje: 'Verificación en dos pasos desactivada.' };
}

export async function regenerarCodigos(uid: number, pwd: string, p: Peticion): Promise<RespuestaPerfil> {
  const u = await cuenta(uid);
  if (!u || Number(u.activo) !== 1) return { success: false, error: 'La verificación en dos pasos no está activa.' };
  const v = await verificarActual(uid, pwd, p);
  if (v !== 'ok') return fallo(v, 'Contraseña incorrecta.');
  const codigos = generarCodigos();
  await sequelize().query('UPDATE admin_users SET two_factor_backup_codes = :c WHERE id = :uid', { replacements: { c: await hashear(codigos), uid } });
  await segLog('regenerar_codigos_2fa', 'Regeneró sus códigos de respaldo de 2FA', uid, p);
  return { success: true, mensaje: 'Códigos de respaldo regenerados. Los anteriores ya no funcionan.', codigos };
}
