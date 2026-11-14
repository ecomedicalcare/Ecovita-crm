import { QueryTypes } from 'sequelize';
import type { DatosPerfil } from '@ecovita/shared';
import { fechaBd, sequelize } from '@/lib/db';
import { opcionales } from '../acceso/columnas';
import { medicoDeUsuario } from '../medicos/vinculo';
import { dosFaRequerido, politica, requisitosPassword } from '../acceso/politica';

/**
 * Datos de Mi perfil = la parte de lectura de perfil.php: la cuenta, los totales del resumen (acciones registradas, hoy,
 * sesiones abiertas) y lo que alimenta el chequeo de seguridad (2FA, códigos de respaldo, edad de la contraseña,
 * intentos fallidos en 7 días, bloqueo, sesiones). Las columnas que el CRM agregó con el tiempo se piden solo si existen.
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
  foto_perfil: string | null;
  created_at: Date | null;
  ultimo_acceso: Date | null;
  ip_ultimo_acceso: string | null;
  last_password_change: Date | null;
  two_factor_backup_codes: string | null;
}

async function contar(sql: string, uid: number, extra: Record<string, unknown> = {}): Promise<number> {
  try {
    const [f] = await sequelize().query<{ n: number | string }>(sql, { type: QueryTypes.SELECT, replacements: { uid, ...extra } });
    return Number(f?.n ?? 0);
  } catch {
    return 0; // tabla ausente
  }
}

const fecha = (d: Date | null) => (d ? new Date(d).toISOString() : null);

export async function leerPerfil(uid: number): Promise<DatosPerfil | null> {
  const extra = await opcionales([
    'telefono', 'google_id', 'foto_perfil', 'created_at', 'ultimo_acceso', 'ip_ultimo_acceso', 'last_password_change', 'two_factor_backup_codes',
  ]);
  const [u] = await sequelize().query<Fila>(
    `SELECT id, username, nombre_completo, email, rol, is_active, intentos_fallidos, bloqueado_hasta, two_factor_enabled,
            requiere_cambio_password, ${extra} FROM admin_users WHERE id = :uid`,
    { type: QueryTypes.SELECT, replacements: { uid } },
  );
  if (!u) return null;

  const pol = await politica();
  const [acciones, hoy, fallos7d, sesCrm, sesEco] = await Promise.all([
    contar('SELECT COUNT(*) AS n FROM activity_logs WHERE admin_user_id = :uid', uid),
    contar('SELECT COUNT(*) AS n FROM activity_logs WHERE admin_user_id = :uid AND DATE(fecha_registro) = CURDATE()', uid),
    contar('SELECT COUNT(*) AS n FROM login_intentos_fallidos WHERE admin_user_id = :uid AND fecha_intento >= NOW() - INTERVAL 7 DAY', uid),
    contar('SELECT COUNT(*) AS n FROM sesiones_activas WHERE admin_user_id = :uid', uid),
    // Sesiones de Ecognia vivas: no revocadas, sin vencer y usadas dentro del tiempo de inactividad (como el refresh)
    contar(
      'SELECT COUNT(DISTINCT familia) AS n FROM jwt_sesiones WHERE admin_user_id = :uid AND revocado_en IS NULL AND expira_en > :ahora AND creado_en >= :desde',
      uid,
      { ahora: fechaBd(new Date()), desde: fechaBd(new Date(Date.now() - pol.inactividadSeg * 1000)) }, // misma zona que al guardar (-04:00)
    ),
  ]);
  const sesiones = sesCrm + sesEco;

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
