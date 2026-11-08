/**
 * Columnas `puede_*` de la tabla `permisos` del CRM PHP (una fila por `admin_user_id`).
 * El catálogo completo vive en `includes/permisos_catalogo.php`; se agregan aquí a medida que se migra cada módulo.
 */
export const PERMISOS = [
  'puede_ver_dashboard',
  'puede_ver_citas',
  'puede_crear_citas',
  'puede_editar_citas',
  'puede_eliminar_citas',
  'puede_ver_pacientes',
  'puede_crear_pacientes',
  'puede_editar_pacientes',
  'puede_eliminar_pacientes',
  'puede_ver_medicos',
  'puede_ver_historia_clinica',
  'puede_ver_certificados',
  'puede_ver_indicaciones',
  'puede_ver_evaluaciones',
  'puede_ver_documentos_legales',
  'puede_ver_empresas',
  'puede_ver_pacs',
  'puede_ver_items',
  'puede_ver_reportes',
  'puede_ver_contabilidad',
] as const;

export type Permiso = (typeof PERMISOS)[number];

/** Roles con acceso total, igual que en el CRM PHP. */
export const ROLES_TOTALES = ['superadmin'] as const;
