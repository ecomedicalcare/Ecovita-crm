import { QueryTypes } from 'sequelize';
import { CATALOGO_PERMISOS, HERENCIA_PERMISOS, PERMISOS } from '@ecovita/shared';
import { sequelize } from '@/lib/db';

/**
 * Permisos por usuario = includes/permisos_catalogo.php: plantilla de fábrica por rol (perm_plantilla_base) + la guardada
 * en roles_permisos (perm_plantilla), normalizar (un permiso sin su «padre» se apaga), asegurar columnas de la tabla
 * `permisos` (las que falten se agregan como el CRM, heredando el valor del permiso viejo), leer y aplicar.
 */
type Valores = Record<string, number>;

/** Clave → permiso del que depende (el 3er dato del catálogo). */
const PADRE: Record<string, string | null> = Object.fromEntries(
  Object.values(CATALOGO_PERMISOS).flatMap(([, , , ps]) => Object.entries(ps as Record<string, readonly [string, string | null, string | null]>).map(([k, v]) => [k, v[2]])),
);
const todos = (v: number): Valores => Object.fromEntries(PERMISOS.map((k) => [k, v]));

const NO_ADMIN = ['puede_eliminar_perm_pacientes', 'puede_eliminar_perm_medicos', 'puede_eliminar_perm_certificados', 'puede_eliminar_perm_pacs',
  'puede_vaciar_papelera_indicaciones', 'puede_eliminar_permanente', 'puede_vaciar_papelera', 'puede_ver_compatibilidad_php', 'puede_reabrir_periodos'];
const ECO = ['puede_usar_eco', 'puede_eco_agenda', 'puede_eco_pacs', 'puede_eco_evaluaciones', 'puede_eco_inventario', 'puede_eco_tareas', 'puede_eco_certificados'];
const VISOR = ['puede_ver_citas', 'puede_ver_tareas', 'puede_ver_pacientes', 'puede_ver_historia_clinica', 'puede_ver_evaluaciones', 'puede_ver_medicos', 'puede_ver_indicaciones',
  'puede_ver_vademecum', 'puede_ver_certificados', 'puede_ver_pacs', 'puede_ver_items', 'puede_ver_inventario', 'puede_ver_dashboard', 'puede_ver_estadisticas', 'puede_ver_graficos', ...ECO];
const PERSONAL = ['puede_ver_citas', 'puede_crear_citas', 'puede_editar_citas', 'puede_cambiar_estado', 'puede_modificar_hora', 'puede_cancelar_citas',
  'puede_enviar_recordatorios', 'puede_enviar_emails', 'puede_ver_tareas', 'puede_ver_pacientes', 'puede_crear_pacientes', 'puede_editar_pacientes',
  'puede_ver_historia_clinica', 'puede_crear_historia_clinica', 'puede_editar_historia_clinica', 'puede_ver_evaluaciones', 'puede_crear_evaluaciones', 'puede_ver_medicos',
  'puede_ver_indicaciones', 'puede_crear_indicaciones', 'puede_editar_indicaciones', 'puede_imprimir_indicaciones', 'puede_ver_vademecum',
  'puede_ver_certificados', 'puede_crear_certificados', 'puede_ver_documentos_legales', 'puede_crear_documentos_legales',
  'puede_ver_pacs', 'puede_subir_pacs', 'puede_crear_pacs', 'puede_ver_items', 'puede_ver_inventario', 'puede_mover_inventario',
  'puede_ver_facturas', 'puede_crear_facturas', 'puede_ver_dashboard', 'puede_ver_estadisticas', 'puede_ver_graficos', 'puede_exportar_pdf', ...ECO];

/** perm_plantilla_base: admin/superadmin todo menos lo irreversible; visor solo ver; el resto, el personal de siempre. */
export function plantillaBase(rol: string): Valores {
  if (rol === 'admin' || rol === 'superadmin') {
    const v = todos(1);
    for (const k of NO_ADMIN) if (k in v) v[k] = 0;
    return v;
  }
  const v = todos(0);
  for (const k of rol === 'visor' ? VISOR : PERSONAL) if (k in v) v[k] = 1;
  return v;
}

/** perm_normalizar: tres vueltas apagando lo que depende de algo apagado. */
export function normalizar(v: Valores): Valores {
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    for (const k of Object.keys(v)) {
      const req = PADRE[k];
      if (req && v[k] && !v[req]) v[k] = 0;
    }
  }
  return v;
}

/** perm_plantilla: la de fábrica + lo guardado en roles_permisos (con herencia para permisos nuevos). */
export async function plantilla(rol: string): Promise<Valores> {
  if (rol === 'superadmin') return todos(1);
  const v = plantillaBase(rol);
  try {
    const filas = await sequelize().query<{ permiso: string; valor: number }>('SELECT permiso, valor FROM roles_permisos WHERE rol = :rol', {
      type: QueryTypes.SELECT,
      replacements: { rol },
    });
    const guardados = new Set<string>();
    for (const f of filas) if (f.permiso in v) (v[f.permiso] = Number(f.valor) ? 1 : 0), guardados.add(f.permiso);
    if (guardados.size) for (const [nuevo, viejo] of Object.entries(HERENCIA_PERMISOS)) if (!guardados.has(nuevo) && guardados.has(viejo) && nuevo in v) v[nuevo] = v[viejo]!;
  } catch {
    /* sin tabla: plantilla de fábrica */
  }
  return normalizar(v);
}

let columnasListas = false;
/** perm_asegurar_columnas: agrega a `permisos` las columnas del catálogo que falten (heredando del permiso viejo). */
async function asegurarColumnas() {
  if (columnasListas) return;
  const existen = new Set(
    (await sequelize().query<{ Field: string }>('SHOW COLUMNS FROM permisos', { type: QueryTypes.SELECT })).map((c) => c.Field),
  );
  const faltan = PERMISOS.filter((k) => !existen.has(k));
  if (faltan.length) {
    await sequelize().query(`ALTER TABLE permisos ${faltan.map((k) => `ADD COLUMN \`${k}\` TINYINT(1) NOT NULL DEFAULT 0`).join(', ')}`);
    for (const [nuevo, viejo] of Object.entries(HERENCIA_PERMISOS)) {
      if (faltan.includes(nuevo as never) && existen.has(viejo)) await sequelize().query(`UPDATE permisos SET \`${nuevo}\` = \`${viejo}\``);
    }
    for (const k of faltan) {
      const req = PADRE[k];
      if (req && /^puede_[a-z0-9_]+$/.test(req)) await sequelize().query(`UPDATE permisos SET \`${k}\` = 0 WHERE \`${req}\` = 0`);
    }
  }
  columnasListas = true;
}

/** perm_de_usuario: todas las claves del catálogo, 0/1. */
export async function permisosDe(uid: number): Promise<Valores> {
  const v = todos(0);
  try {
    const [f] = await sequelize().query<Record<string, unknown>>('SELECT * FROM permisos WHERE admin_user_id = :uid LIMIT 1', { type: QueryTypes.SELECT, replacements: { uid } });
    if (f) for (const k of Object.keys(v)) v[k] = Number(f[k] ?? 0) ? 1 : 0;
  } catch {
    /* sin fila */
  }
  return v;
}

/** perm_aplicar: escribe los permisos (solo claves del catálogo, normalizados). */
export async function aplicar(uid: number, valores: Valores): Promise<boolean> {
  try {
    await asegurarColumnas();
    const v = normalizar({ ...todos(0), ...Object.fromEntries(Object.entries(valores).filter(([k]) => (PERMISOS as readonly string[]).includes(k)).map(([k, x]) => [k, x ? 1 : 0])) });
    const cols = Object.keys(v);
    const [existe] = await sequelize().query('SELECT id FROM permisos WHERE admin_user_id = :uid', { type: QueryTypes.SELECT, replacements: { uid } });
    const r: Record<string, number> = { uid, ...Object.fromEntries(cols.map((c, i) => [`p${i}`, v[c]!])) };
    if (existe) await sequelize().query(`UPDATE permisos SET ${cols.map((c, i) => `\`${c}\` = :p${i}`).join(', ')} WHERE admin_user_id = :uid`, { replacements: r });
    else await sequelize().query(`INSERT INTO permisos (\`admin_user_id\`, ${cols.map((c) => `\`${c}\``).join(', ')}) VALUES (:uid, ${cols.map((_, i) => `:p${i}`).join(', ')})`, { replacements: r });
    return true;
  } catch (e) {
    console.error('[permisos]', (e as Error).message);
    return false;
  }
}

/** asignarPermisosPorRol: aplica la plantilla del rol. */
export const asignarPorRol = async (uid: number, rol: string) => aplicar(uid, await plantilla(rol));

/** Módulo del catálogo de cada permiso (perm_indice: columna `modulo` de roles_permisos). */
const MODULO: Record<string, string> = Object.fromEntries(
  Object.entries(CATALOGO_PERMISOS).flatMap(([m, [, , , ps]]) => Object.keys(ps).map((k) => [k, m])),
);
export const ROLES_PLANTILLA = ['admin', 'editor', 'visor'] as const;

/** perm_guardar_plantilla: guarda la plantilla de un rol (normalizada) en roles_permisos, como el CRM. */
export async function guardarPlantilla(rol: string, valores: Valores): Promise<boolean> {
  if (!(ROLES_PLANTILLA as readonly string[]).includes(rol)) return false;
  try {
    // La misma tabla que crea el CRM (perm_guardar_plantilla) si todavía no existe
    await sequelize().query(`CREATE TABLE IF NOT EXISTS roles_permisos (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, rol VARCHAR(60) NOT NULL, permiso VARCHAR(100) NOT NULL,
      valor TINYINT(1) NOT NULL DEFAULT 0, modulo VARCHAR(60) NOT NULL DEFAULT 'general',
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_rol_permiso (rol, permiso)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    const v = normalizar({ ...todos(0), ...Object.fromEntries(Object.entries(valores).filter(([k]) => k in MODULO).map(([k, x]) => [k, x ? 1 : 0])) });
    const filas = Object.entries(v);
    const r: Record<string, unknown> = { rol };
    filas.forEach(([k, x], i) => Object.assign(r, { [`k${i}`]: k, [`v${i}`]: x, [`m${i}`]: MODULO[k] ?? 'general' }));
    await sequelize().query(
      `INSERT INTO roles_permisos (rol, permiso, valor, modulo) VALUES ${filas.map((_, i) => `(:rol, :k${i}, :v${i}, :m${i})`).join(', ')}
       ON DUPLICATE KEY UPDATE valor = VALUES(valor), modulo = VALUES(modulo)`,
      { replacements: r },
    );
    return true;
  } catch (e) {
    console.error('[permisos] plantilla', (e as Error).message);
    return false;
  }
}
