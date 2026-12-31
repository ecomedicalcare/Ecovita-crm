/** Módulos con menú propio (map-4), sin cargar sus menús: el título del celular solo necesita saber si abre uno. Igual a las claves de MENUS_PROPIOS (lo revisa la prueba). */
export const CON_MENU_PROPIO: ReadonlySet<string> = new Set([
  'agenda', 'certificados', 'compras', 'consultorio', 'contabilidad', 'contactos', 'documentos_legales', 'evaluacion_medica', 'facturacion', 'historia_clinica',
  'inventario', 'item', 'medicos', 'nomina', 'ordenes', 'pacientes', 'pacs', 'perfil', 'recetas', 'reportes', 'tareas', 'tesoreria', 'usuarios', 'vademecum',
]);
