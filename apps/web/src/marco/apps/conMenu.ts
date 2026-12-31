/** Módulos con menú propio (map-4), sin cargar sus menús: el título del celular solo necesita saber si abre uno. Igual a las claves de MENUS_PROPIOS (lo revisa la prueba). */
export const CON_MENU_PROPIO: ReadonlySet<string> = new Set([
  'agenda', 'certificados', 'compras', 'contabilidad', 'contactos', 'documentos_legales', 'facturacion', 'historia_clinica', 'inventario', 'nomina', 'ordenes', 'pacientes',
  'pacs', 'recetas', 'reportes', 'tareas', 'tesoreria',
]);
