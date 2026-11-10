import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { QueryTypes } from 'sequelize';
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

/** Token vigente (sin consumirlo) con los datos de su usuario (seg_token_buscar). */
export interface TokenUsuario {
  token_id: number;
  id: number;
  username: string;
  email: string;
  nombre_completo: string | null;
  password: string;
  is_active: number;
}
export async function buscarToken(crudo: string, tipo: TipoToken): Promise<TokenUsuario | null> {
  if (!/^[a-f0-9]{64}$/.test(crudo)) return null;
  try {
    const [f] = await sequelize().query<TokenUsuario>(
      `SELECT t.id AS token_id, u.id, u.username, u.email, u.nombre_completo, u.password, u.is_active
         FROM auth_tokens t JOIN admin_users u ON u.id = t.admin_user_id
        WHERE t.token_hash = :hash AND t.tipo = :tipo AND t.usado_en IS NULL AND t.expira_en > NOW() LIMIT 1`,
      { type: QueryTypes.SELECT, replacements: { hash: createHash('sha256').update(crudo).digest('hex'), tipo } },
    );
    return f ?? null;
  } catch {
    return null;
  }
}

/** Marca el token como usado. true solo si lo consumió esta llamada (un solo uso, aun con dos clics a la vez). */
export async function consumirToken(id: number): Promise<boolean> {
  const [, meta] = await sequelize().query('UPDATE auth_tokens SET usado_en = NOW() WHERE id = :id AND usado_en IS NULL', { replacements: { id } });
  return Number((meta as { affectedRows?: number })?.affectedRows ?? 0) === 1;
}

/** Cuántos enlaces de un tipo se pidieron en los últimos minutos, por usuario o por red (seg_token_conteo). */
export async function conteoTokens(tipo: TipoToken, por: { uid: number } | { ip: string }, minutos: number): Promise<number> {
  try {
    const [f] = await sequelize().query<{ n: number | string }>(
      `SELECT COUNT(*) AS n FROM auth_tokens WHERE tipo = :tipo AND ${'uid' in por ? 'admin_user_id = :v' : 'ip_solicitud = :v'} AND creado_en >= DATE_SUB(NOW(), INTERVAL :min MINUTE)`,
      { type: QueryTypes.SELECT, replacements: { tipo, v: 'uid' in por ? por.uid : por.ip, min: minutos } },
    );
    return Number(f?.n ?? 0);
  } catch {
    return 0;
  }
}
