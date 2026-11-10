import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { sequelize } from '@/lib/db';
import { env } from '@/lib/env';

/**
 * Enlaces de un solo uso = seg_token_crear / seg_token_invalidar de auth_seguridad.php, en la misma tabla auth_tokens:
 * el token en claro solo viaja en el correo; en la BD queda su SHA-256. Los anteriores del mismo tipo se anulan.
 */
export type TipoToken = 'reset' | 'verificar' | 'invitacion';

export async function invalidarTokens(uid: number, tipo: TipoToken) {
  try {
    await sequelize().query('UPDATE auth_tokens SET usado_en = NOW() WHERE admin_user_id = :uid AND tipo = :tipo AND usado_en IS NULL', { replacements: { uid, tipo } });
  } catch {
    /* la tabla aún no existe: nada que anular */
  }
}

export async function crearToken(uid: number, tipo: TipoToken, minutos: number, ip: string): Promise<string | null> {
  await invalidarTokens(uid, tipo);
  const crudo = randomBytes(32).toString('hex');
  try {
    await sequelize().query(
      'INSERT INTO auth_tokens (admin_user_id, tipo, token_hash, expira_en, ip_solicitud) VALUES (:uid, :tipo, :hash, DATE_ADD(NOW(), INTERVAL :min MINUTE), :ip)',
      { replacements: { uid, tipo, hash: createHash('sha256').update(crudo).digest('hex'), min: Math.max(5, minutos), ip } },
    );
    return crudo;
  } catch {
    return null;
  }
}

/**
 * Marca de tiempo del formulario de «Solicitar acceso» ($_SESSION['login_form_t'] del CRM): firmada, para saber
 * cuánto tardó la persona en llenarlo (un robot lo envía en menos de 3 segundos).
 */
const claveForm = () => new TextEncoder().encode(`${env().JWT_ACCESS_SECRET}:form`);
export const firmarFormulario = () =>
  new SignJWT({ typ: 'form' }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('2h').sign(claveForm());
export async function segundosDesdeFormulario(token: string): Promise<number> {
  try {
    const { payload } = await jwtVerify(token, claveForm(), { algorithms: ['HS256'] });
    return payload.typ === 'form' && payload.iat ? Date.now() / 1000 - payload.iat : 0;
  } catch {
    return 0;
  }
}
