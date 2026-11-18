import { ej, num, uno, type Cliente } from '../pg';
import { olvidarEstado } from './estado';

/**
 * Cuenta y sesiones en PostgreSQL (reemplazan los modelos Sequelize AdminUser y JwtSesion del MySQL).
 * La cuenta conserva los nombres que usa el resto de la API (username, nombreCompleto…).
 */
export interface Usuario {
  id: number;
  username: string;
  email: string;
  password: string;
  nombreCompleto: string;
  rol: string;
  isActive: number;
  intentosFallidos: number;
  bloqueadoHasta: Date | null;
  twoFactorEnabled: number;
  requiereCambioPassword: number;
}

/** Usuario por id (los de la papelera no existen para la sesión). */
export const buscarUsuario = (id: number) =>
  uno<Usuario & Record<string, unknown>>(
    `SELECT id, usuario AS "username", email, password_hash AS "password", nombre AS "nombreCompleto", rol, activo::int AS "isActive",
            intentos_fallidos AS "intentosFallidos", bloqueado_hasta AS "bloqueadoHasta", dosfa_activo::int AS "twoFactorEnabled",
            requiere_cambio_password::int AS "requiereCambioPassword"
       FROM seguridad.usuarios WHERE id = :id AND deleted_at IS NULL`,
    { id },
  ) as Promise<Usuario | undefined>;

export interface Sesion { id: number; usuarioId: number; revocadoEn: Date | null; creadoEn: Date }

export const sesionPorJti = (jtiHash: string) =>
  uno<Sesion & Record<string, unknown>>(
    'SELECT id, usuario_id AS "usuarioId", revocado_en AS "revocadoEn", creado_en AS "creadoEn" FROM seguridad.sesiones WHERE jti_hash = :h',
    { h: jtiHash },
  ) as Promise<Sesion | undefined>;

export async function crearSesion(s: { usuarioId: number; jtiHash: string; familia: string; expiraEn: Date; ip: string | null; agente: string | null }, c?: Cliente) {
  await ej(
    'INSERT INTO seguridad.sesiones (usuario_id, jti_hash, familia, expira_en, ip, agente) VALUES (:u, :h, :f::uuid, :e, :ip, :a)',
    { u: s.usuarioId, h: s.jtiHash, f: s.familia, e: s.expiraEn, ip: s.ip, a: s.agente },
    c,
  );
}

/**
 * Reclama la sesión del refresh que se está rotando: la revoca solo si seguía viva (de forma atómica). Si otra petición
 * ya la usó, devuelve false (reutilización: R-05 de la auditoría, antes leer y revocar eran dos pasos separados).
 */
export const reclamarSesion = async (id: number, c: Cliente) =>
  (await ej('UPDATE seguridad.sesiones SET revocado_en = now() WHERE id = :id AND revocado_en IS NULL', { id }, c)) === 1;

export const revocarSesion = (id: number) => ej('UPDATE seguridad.sesiones SET revocado_en = now() WHERE id = :id', { id });

/** Revoca todas las sesiones vivas de una familia (reutilización detectada o logout). */
export async function revocarFamiliaPg(familia: string) {
  await ej('UPDATE seguridad.sesiones SET revocado_en = now() WHERE familia = :f::uuid AND revocado_en IS NULL', { f: familia });
  olvidarEstado();
}

/** Hora en que empezó la familia (primer token emitido), en milisegundos; 0 si no hay. */
export const inicioFamilia = (familia: string) =>
  num("SELECT coalesce(extract(epoch FROM min(creado_en)) * 1000, 0) FROM seguridad.sesiones WHERE familia = :f::uuid", { f: familia });
