import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { ej, num, uno } from '@/lib/pg';
import { env } from '@/lib/env';

/**
 * Enlaces de un solo uso = seg_token_crear / seg_token_invalidar de auth_seguridad.php, en seguridad.tokens:
 * el token en claro solo viaja en el correo; en la BD queda su SHA-256. Los anteriores del mismo tipo se anulan.
 */
export type TipoToken = 'reset' | 'verificar' | 'invitacion';

export async function invalidarTokens(uid: number, tipo: TipoToken) {
  try {
    await ej('UPDATE seguridad.tokens SET usado_en = now() WHERE usuario_id = :uid AND tipo = :tipo AND usado_en IS NULL', { uid, tipo });
  } catch {
    /* la tabla aún no existe: nada que anular */
  }
}

export async function crearToken(uid: number, tipo: TipoToken, minutos: number, ip: string): Promise<string | null> {
  await invalidarTokens(uid, tipo);
  const crudo = randomBytes(32).toString('hex');
  try {
    await ej(
      'INSERT INTO seguridad.tokens (usuario_id, tipo, token_hash, expira_en, ip_solicitud) VALUES (:uid, :tipo, :hash, now() + make_interval(mins => :min), :ip)',
      { uid, tipo, hash: createHash('sha256').update(crudo).digest('hex'), min: Math.max(5, minutos), ip },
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
    const f = await uno<TokenUsuario>(
      `SELECT t.id AS token_id, u.id, u.usuario AS username, u.email, u.nombre AS nombre_completo, u.password_hash AS password, u.activo::int AS is_active
         FROM seguridad.tokens t JOIN seguridad.usuarios u ON u.id = t.usuario_id
        WHERE t.token_hash = :hash AND t.tipo = :tipo AND t.usado_en IS NULL AND t.expira_en > now() AND u.deleted_at IS NULL LIMIT 1`,
      { hash: createHash('sha256').update(crudo).digest('hex'), tipo },
    );
    return f ?? null;
  } catch {
    return null;
  }
}

/** Marca el token como usado. true solo si lo consumió esta llamada (un solo uso, aun con dos clics a la vez). */
export async function consumirToken(id: number): Promise<boolean> {
  return (await ej('UPDATE seguridad.tokens SET usado_en = now() WHERE id = :id AND usado_en IS NULL', { id })) === 1;
}

/** Cuántos enlaces de un tipo se pidieron en los últimos minutos, por usuario o por red (seg_token_conteo). */
export async function conteoTokens(tipo: TipoToken, por: { uid: number } | { ip: string }, minutos: number): Promise<number> {
  try {
    return await num(
      `SELECT count(*) FROM seguridad.tokens WHERE tipo = :tipo AND ${'uid' in por ? 'usuario_id = :v' : 'ip_solicitud = :v'} AND creado_en >= now() - make_interval(mins => :min)`,
      { tipo, v: 'uid' in por ? por.uid : por.ip, min: minutos },
    );
  } catch {
    return 0;
  }
}
