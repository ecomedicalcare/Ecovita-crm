import { resolverPermisos } from '@ecovita/shared';
import type { Mapa } from '../tipos';

/** Seguridad: usuarios (+ su papelera), permisos normalizados, preferencias, dispositivos, intentos y contraseñas. */
const U = 'seguridad.usuarios';

export const SEGURIDAD: Mapa[] = [
  {
    clave: 'usuarios', titulo: 'Usuarios', origen: 'admin_users', destino: U,
    columnas: {
      usuario: 'username', email: 'email', google_id: 'google_id', password_hash: 'password', nombre: { de: 'nombre_completo', def: '' }, telefono: 'telefono',
      foto: 'foto_perfil', bio: 'bio', especialidad: 'especialidad', exequatur: 'exequatur', rol: { de: 'rol', def: 'visor' }, activo: { de: 'is_active', tipo: 'bool', def: true },
      ultimo_acceso: { de: 'ultimo_acceso', tipo: 'fechahora' }, ip_ultimo_acceso: 'ip_ultimo_acceso', intentos_fallidos: { de: 'intentos_fallidos', tipo: 'int', def: 0 },
      bloqueado_hasta: { de: 'bloqueado_hasta', tipo: 'fechahora' }, password_cambiado_en: { de: 'last_password_change', tipo: 'fechahora' },
      requiere_cambio_password: { de: 'requiere_cambio_password', tipo: 'bool', def: false }, dosfa_secreto: 'two_factor_secret',
      dosfa_activo: { de: 'two_factor_enabled', tipo: 'bool', def: false }, dosfa_respaldo: { de: 'two_factor_backup_codes', tipo: 'json' },
      dosfa_ultimo_paso: { de: 'two_factor_ultimo_paso', tipo: 'int' }, max_sesiones: { de: 'max_sesiones', tipo: 'int' }, origen: 'origen',
      email_verificado_en: { de: 'email_verificado_en', tipo: 'fechahora' }, aprobado_en: { de: 'aprobado_en', tipo: 'fechahora' }, solicitud_nota: 'solicitud_nota',
      registro_ip: 'registro_ip', notas_internas: 'notas_internas',
      creado_en: { fn: (f) => f.created_at ?? f.fecha_creacion, tipo: 'fechahora', def: new Date().toISOString() },
      actualizado_en: { fn: (f) => f.fecha_modificacion ?? f.ultima_modificacion ?? f.created_at, tipo: 'fechahora', def: new Date().toISOString() },
    },
  },
  {
    // Usuarios en la papelera del CRM: vuelven a su tabla como borrados (con su motivo)
    clave: 'usuarios_papelera', titulo: 'Usuarios en la papelera', origen: 'papelera_usuarios', destino: U, legacy: 'usuario_id_original', orden: 'id',
    columnas: {
      usuario: 'username', email: 'email', password_hash: 'password_hash', nombre: { de: 'nombre_completo', def: '' }, telefono: 'telefono', foto: 'foto_perfil', bio: 'bio',
      rol: { de: 'rol', def: 'visor' }, activo: { def: false, fn: () => false, tipo: 'bool' }, notas_internas: 'notas_internas',
      intentos_fallidos: { de: 'intentos_fallidos', tipo: 'int', def: 0 }, ultimo_acceso: { de: 'ultimo_acceso', tipo: 'fechahora' },
      creado_en: { de: 'created_at_original', tipo: 'fechahora', def: new Date().toISOString() },
      deleted_at: { de: 'fecha_eliminacion', tipo: 'fechahora', def: new Date().toISOString() }, deleted_by: { de: 'eliminado_por', ref: U }, motivo_borrado: 'motivo_eliminacion',
    },
  },
  {
    clave: 'rol_permisos', titulo: 'Permisos por defecto de cada rol', origen: 'roles_permisos', destino: 'seguridad.rol_permisos', sinId: true,
    columnas: { rol: 'rol', permiso: 'permiso', valor: { de: 'valor', tipo: 'bool', def: false }, modulo: { de: 'modulo', def: 'general' }, actualizado_en: { de: 'updated_at', tipo: 'fechahora', def: new Date().toISOString() } },
  },
  {
    // permisos: una columna por permiso (140) → una fila por permiso concedido (se reemplazan los del usuario)
    clave: 'usuario_permisos', titulo: 'Permisos de cada usuario', origen: 'permisos', destino: 'seguridad.usuario_permisos', columnas: {},
    especial: async (c, filas, refs) => {
      const usuarios = await refs(U);
      let n = 0;
      for (const f of filas) {
        const uid = usuarios.get(String(f.admin_user_id));
        if (!uid) continue;
        // Igual que el CRM: un permiso cuya columna aún no existía hereda del permiso viejo (perm_herencia)
        const concedidos = resolverPermisos(f, '');
        await c.query('DELETE FROM seguridad.usuario_permisos WHERE usuario_id = $1', [uid]);
        if (concedidos.length) await c.query('INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT $1, unnest($2::text[])', [uid, concedidos]);
        n++;
      }
      return n;
    },
  },
  {
    // Usuarios en la papelera del CRM: sus permisos estaban guardados en JSON; se restauran con la cuenta
    clave: 'papelera_permisos', titulo: 'Permisos de usuarios en la papelera', origen: 'papelera_usuarios', destino: 'seguridad.usuario_permisos', columnas: {},
    especial: async (c, filas, refs) => {
      const usuarios = await refs(U);
      let n = 0;
      for (const f of filas) {
        const uid = usuarios.get(String(f.usuario_id_original));
        if (!uid || !f.permisos_json) continue;
        let perms: Record<string, unknown> = {};
        try { perms = JSON.parse(String(f.permisos_json)) as Record<string, unknown>; } catch { continue; }
        const concedidos = resolverPermisos(perms, '');
        await c.query('DELETE FROM seguridad.usuario_permisos WHERE usuario_id = $1', [uid]);
        if (concedidos.length) await c.query('INSERT INTO seguridad.usuario_permisos (usuario_id, permiso) SELECT $1, unnest($2::text[])', [uid, concedidos]);
        n++;
      }
      return n;
    },
  },
  {
    clave: 'preferencias', titulo: 'Preferencias de Personalizar', origen: 'usuario_preferencias', destino: 'seguridad.usuario_preferencias', orden: 'usuario_id', columnas: {},
    especial: async (c, filas, refs) => {
      const usuarios = await refs(U);
      let n = 0;
      for (const f of filas) {
        const uid = usuarios.get(String(f.usuario_id));
        if (!uid) continue;
        let prefs: unknown = {};
        try { prefs = JSON.parse(String(f.prefs ?? '{}')); } catch { prefs = {}; }
        await c.query(
          `INSERT INTO seguridad.usuario_preferencias (usuario_id, prefs) VALUES ($1, $2) ON CONFLICT (usuario_id) DO UPDATE SET prefs = EXCLUDED.prefs, actualizado_en = now()`,
          [uid, JSON.stringify(prefs)]);
        n++;
      }
      return n;
    },
  },
  {
    clave: 'dispositivos', titulo: 'Dispositivos de confianza', origen: 'dispositivos_confianza', destino: 'seguridad.dispositivos_confianza',
    columnas: { usuario_id: { de: 'admin_user_id', ref: U, requerido: true }, token_hash: 'token_hash', nombre: 'device_name', ip: 'ip_address', vence_en: { de: 'expires_at', tipo: 'fechahora' }, creado_en: { de: 'created_at', tipo: 'fechahora', def: new Date().toISOString() } },
  },
  {
    clave: 'intentos_login', titulo: 'Intentos fallidos de acceso', origen: 'login_intentos_fallidos', destino: 'seguridad.intentos_acceso', legacyTabla: 'login_intentos_fallidos',
    columnas: { tipo: { fn: () => 'login' }, usuario_id: { de: 'admin_user_id', ref: U }, usuario_intentado: 'usuario_intentado', motivo: 'motivo', ip: 'ip_address', agente: 'user_agent', creado_en: { de: 'fecha_intento', tipo: 'fechahora', def: new Date().toISOString() } },
  },
  {
    clave: 'intentos_viejos', titulo: 'Intentos de acceso (registro antiguo)', origen: 'login_attempts', destino: 'seguridad.intentos_acceso', legacyTabla: 'login_attempts',
    columnas: { tipo: { fn: () => 'login' }, usuario_intentado: 'username', ip: 'ip_address', creado_en: { de: 'attempted_at', tipo: 'fechahora', def: new Date().toISOString() } },
  },
  {
    clave: 'intentos_validacion', titulo: 'Intentos de verificación de documentos', origen: 'validacion_intentos', destino: 'seguridad.intentos_acceso', legacyTabla: 'validacion_intentos',
    columnas: { tipo: { fn: () => 'verificacion' }, ip: 'ip', token: 'token', creado_en: { de: 'created_at', tipo: 'fechahora', def: new Date().toISOString() } },
  },
  {
    clave: 'cambios_password', titulo: 'Historial de contraseñas', origen: 'cambios_password', destino: 'seguridad.cambios_password',
    columnas: { usuario_id: { de: 'admin_user_id', ref: U, requerido: true }, password_anterior: 'password_anterior', cambiado_por: { de: 'cambiado_por', ref: U }, motivo: 'motivo', ip: 'ip_address', creado_en: { de: 'fecha_cambio', tipo: 'fechahora', def: new Date().toISOString() } },
  },
];
