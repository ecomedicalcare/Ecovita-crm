import { configurados } from '../acceso/externo/proveedores';
import type { DatosPerfil } from '@ecovita/shared';
import { num, uno } from '@/lib/pg';
import { medicoDeUsuario } from '../medicos/vinculo';
import { dosFaRequerido, politica, requisitosPassword } from '../acceso/politica';

/**
 * Datos de Mi perfil = la parte de lectura de perfil.php: la cuenta, los totales del resumen (acciones registradas, hoy,
 * sesiones abiertas) y lo que alimenta el chequeo de seguridad (2FA, códigos de respaldo, edad de la contraseña,
 * intentos fallidos en 7 días, bloqueo, sesiones). En PostgreSQL (seguridad.usuarios, sistema.auditoria, seguridad.sesiones).
 */
interface Fila {
  id: number;
  username: string;
  nombre_completo: string | null;
  email: string;
  rol: string;
  is_active: number;
  intentos_fallidos: number;
  bloqueado_hasta: Date | null;
  two_factor_enabled: number;
  requiere_cambio_password: number;
  telefono: string | null;
  google_id: string | null;
  microsoft_id: string | null;
  foto_perfil: string | null;
  created_at: Date | null;
  ultimo_acceso: Date | null;
  ip_ultimo_acceso: string | null;
  last_password_change: Date | null;
  two_factor_backup_codes: string | null;
}

async function contar(sql: string, uid: number, extra: Record<string, unknown> = {}): Promise<number> {
  try {
    return await num(sql, { uid, ...extra });
  } catch {
    return 0;
  }
}

const fecha = (d: Date | null) => (d ? new Date(d).toISOString() : null);

export async function leerPerfil(uid: number): Promise<DatosPerfil | null> {
  const u = await uno<Fila & Record<string, unknown>>(
    `SELECT id, usuario AS username, nombre AS nombre_completo, email, rol, activo::int AS is_active, intentos_fallidos, bloqueado_hasta,
            dosfa_activo::int AS two_factor_enabled, requiere_cambio_password::int AS requiere_cambio_password, telefono, google_id, microsoft_id, foto AS foto_perfil,
            creado_en AS created_at, ultimo_acceso, ip_ultimo_acceso, password_cambiado_en AS last_password_change, dosfa_respaldo::text AS two_factor_backup_codes
       FROM seguridad.usuarios WHERE id = :uid AND deleted_at IS NULL`,
    { uid },
  );
  if (!u) return null;

  const pol = await politica();
  const [acciones, hoy, fallos7d, sesiones] = await Promise.all([
    contar('SELECT count(*) FROM sistema.auditoria WHERE usuario_id = :uid AND deleted_at IS NULL', uid),
    contar('SELECT count(*) FROM sistema.auditoria WHERE usuario_id = :uid AND deleted_at IS NULL AND creado_en::date = current_date', uid),
    contar("SELECT count(*) FROM seguridad.intentos_acceso WHERE usuario_id = :uid AND tipo = 'login' AND creado_en >= now() - interval '7 days'", uid),
    // Sesiones de Ecognia vivas: no revocadas, sin vencer y usadas dentro del tiempo de inactividad (como el refresh)
    contar(
      'SELECT count(DISTINCT familia) FROM seguridad.sesiones WHERE usuario_id = :uid AND revocado_en IS NULL AND expira_en > now() AND creado_en >= :desde',
      uid,
      { desde: new Date(Date.now() - pol.inactividadSeg * 1000) },
    ),
  ]);

  let respaldo = 0;
  if (Number(u.two_factor_enabled) === 1) {
    try {
      respaldo = (JSON.parse(u.two_factor_backup_codes ?? '[]') as unknown[]).length;
    } catch {
      respaldo = 0;
    }
  }
  const pwdDesde = u.last_password_change ?? u.created_at;
  const pwdDias = pwdDesde ? Math.max(0, Math.floor((Date.now() - new Date(pwdDesde).getTime()) / 86400_000)) : 0;

  const medico = await medicoDeUsuario(uid);
  return {
    medico,
    usuario: {
      id: u.id,
      username: u.username,
      nombre: u.nombre_completo ?? '',
      email: u.email,
      telefono: u.telefono ?? '',
      rol: u.rol,
      foto: u.foto_perfil ?? '',
      activo: Number(u.is_active) === 1,
      creado: fecha(u.created_at),
      ultimoAcceso: fecha(u.ultimo_acceso),
      ipUltimoAcceso: u.ip_ultimo_acceso,
      google: !!u.google_id,
      microsoft: !!u.microsoft_id,
      externos: configurados(),
    },
    stats: { acciones, hoy, sesiones },
    seguridad: {
      dosPasos: Number(u.two_factor_enabled) === 1,
      exigido: dosFaRequerido(pol, u.rol),
      respaldo,
      pwdCambio: fecha(pwdDesde),
      pwdDias,
      pwdLimite: pol.pwdVenceDias > 0 ? pol.pwdVenceDias : 180,
      pwdVenceDias: pol.pwdVenceDias,
      fallos7d,
      bloqueada: !!u.bloqueado_hasta && new Date(u.bloqueado_hasta).getTime() > Date.now(),
      sesiones,
      requiereCambio: Number(u.requiere_cambio_password) === 1,
    },
    requisitos: requisitosPassword(pol),
  };
}
