import { QueryTypes } from 'sequelize';
import { fechaBd, sequelize } from '@/lib/db';
import { columnaExiste } from '../acceso/columnas';

/**
 * restaurarUno() de papelera-usuarios-actions.php: vuelve a crear la cuenta con su mismo id y su contraseña de antes,
 * activa y sin intentos fallidos, y sus permisos guardados (solo las columnas que existen hoy en `permisos`). Si el id
 * ya está ocupado por la misma cuenta, solo la reactiva; si el usuario o el correo los usa otra cuenta, no restaura.
 */
/** Fecha leída de la base → texto en su misma zona (-04:00), para no correrla de hora al volver a escribirla. */
const fb = (d: unknown) => (d instanceof Date ? fechaBd(d) : d ?? null);
const q = (sql: string, r: Record<string, unknown>) => sequelize().query(sql, { replacements: r });
const sel = <T extends object>(sql: string, r: Record<string, unknown>) => sequelize().query<T>(sql, { type: QueryTypes.SELECT, replacements: r });

export async function restaurarFila(f: Record<string, unknown>, yo: number): Promise<boolean> {
  const uid = Number(f.usuario_id_original);
  const [ocupado] = await sel<{ username: string }>('SELECT username FROM admin_users WHERE id = :uid', { uid });
  if (ocupado) {
    if (ocupado.username !== f.username) return false;
    await q('UPDATE admin_users SET is_active = 1, bloqueado_hasta = NULL WHERE id = :uid', { uid });
  } else {
    if ((await sel('SELECT id FROM admin_users WHERE username = :u OR email = :e LIMIT 1', { u: f.username, e: f.email })).length) return false;
    const cols: Record<string, unknown> = {
      id: uid, username: f.username, email: f.email, password: f.password_hash, nombre_completo: f.nombre_completo, rol: f.rol, is_active: 1, intentos_fallidos: 0,
    };
    const opc: [string, unknown][] = [
      ['foto_perfil', f.foto_perfil], ['bio', f.bio], ['telefono', f.telefono], ['ip_ultimo_acceso', f.ip_ultimo_acceso], ['ultimo_acceso', fb(f.ultimo_acceso)],
      ['notas_internas', f.notas_internas], ['creado_por', yo], ['created_at', fb(f.created_at_original ?? new Date())],
    ];
    for (const [c, v] of opc) if (await columnaExiste('admin_users', c)) cols[c] = v ?? null;
    try {
      await q(`INSERT INTO admin_users (${Object.keys(cols).join(', ')}) VALUES (${Object.keys(cols).map((c) => `:${c}`).join(', ')})`, cols);
    } catch (e) {
      console.error('[papelera usuarios] restaurar', (e as Error).message);
      return false;
    }
  }
  // Permisos guardados: solo columnas que existen hoy (un permiso retirado hacía fallar el INSERT en el CRM viejo)
  if (f.permisos_json && !(await sel('SELECT id FROM permisos WHERE admin_user_id = :uid', { uid })).length) {
    try {
      const perms = JSON.parse(String(f.permisos_json)) as Record<string, unknown>;
      const existen = new Set((await sel<{ Field: string }>('SHOW COLUMNS FROM permisos', {})).map((c) => c.Field));
      const v: Record<string, unknown> = { admin_user_id: uid };
      for (const [c, x] of Object.entries(perms)) if (c !== 'id' && c !== 'admin_user_id' && existen.has(c) && /^[a-z0-9_]+$/.test(c)) v[c] = x;
      const ks = Object.keys(v);
      await q(`INSERT IGNORE INTO permisos (${ks.map((k) => `\`${k}\``).join(', ')}) VALUES (${ks.map((_, i) => `:p${i}`).join(', ')})`,
        Object.fromEntries(ks.map((k, i) => [`p${i}`, v[k]])));
    } catch (e) {
      console.error('[papelera usuarios] permisos', (e as Error).message);
    }
  }
  await q('DELETE FROM papelera_usuarios WHERE id = :id', { id: f.id });
  return true;
}
