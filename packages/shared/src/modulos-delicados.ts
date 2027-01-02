/**
 * Módulos delicados (Carlos, 1-ene-2027): para abrirlos hace falta la verificación en dos pasos. Una sola lista para la web
 * (`web`, sus pantallas) y la API (`api`, lo que responde detrás). Ventas, Caja, Agenda y lo clínico quedan fuera a propósito:
 * es el trabajo de cada minuto en el mostrador y en la consulta.
 */
export interface ModuloDelicado { titulo: string; web: readonly string[]; api: readonly string[] }

export const MODULOS_DELICADOS: readonly ModuloDelicado[] = [
  { titulo: 'Contabilidad', web: ['/contabilidad'], api: ['/api/contabilidad'] },
  { titulo: 'Tesorería', web: ['/tesoreria'], api: ['/api/tesoreria'] },
  { titulo: 'Compras', web: ['/compras'], api: ['/api/compras'] },
  { titulo: 'Nómina', web: ['/nomina'], api: ['/api/nomina', '/api/honorarios'] },
  { titulo: 'Reportes', web: ['/reportes'], api: ['/api/reportes'] },
  { titulo: 'Certificación e-CF', web: ['/certificacion-ecf'], api: ['/api/ecf/certificacion'] },
  { titulo: 'Usuarios y permisos', web: ['/gestionar-usuarios', '/perfil/:id'], api: ['/api/usuarios'] },
  { titulo: 'Seguridad y accesos', web: ['/configuracion/seguridad'],
    api: ['/api/configuracion/monitor_seguridad', '/api/configuracion/accion_seguridad', '/api/configuracion/bitacora', '/api/configuracion/bitacora_detalle', '/api/configuracion/bitacora_exportar'] },
  { titulo: 'Base de datos y respaldos', web: ['/base-datos', '/migracion'], api: ['/api/basedatos', '/api/respaldos', '/api/migracion'] },
];

/** Las secciones de Configuraciones › Seguridad y accesos: se guardan por la ruta común, así que la API las mira por su `tab`. */
export const SECCIONES_DELICADAS: readonly string[] = ['seguridad', 'permisos', 'bitacora'];

const dentro = (ruta: string, base: string) => ruta === base || ruta.startsWith(`${base}/`);

/** El módulo delicado de una ruta de la API, o undefined. */
export const delicadoDeApi = (ruta: string) => MODULOS_DELICADOS.find((m) => m.api.some((b) => dentro(ruta, b)));

/** El módulo delicado de una pantalla, o undefined. `/perfil/:id` es el perfil de otra persona; el propio (`/perfil`) no entra. */
export const delicadoDeWeb = (ruta: string) =>
  MODULOS_DELICADOS.find((m) => m.web.some((b) => (b.endsWith('/:id') ? ruta.startsWith(b.slice(0, -3)) && ruta.length > b.length - 3 : dentro(ruta, b))));

/**
 * Cómo está esta sesión para abrir un módulo delicado:
 * 'ok' ya puso su segundo paso · 'codigo' lo tiene activo y falta ponerlo · 'plazo' no lo tiene y le quedan `dias` para
 * activarlo (mientras tanto entra) · 'activar' se acabó el plazo.
 */
export interface DosPasosSesion { estado: 'ok' | 'codigo' | 'plazo' | 'activar'; dias?: number; /** Su rol los necesita para entrar (administradores), no solo para lo delicado */ alEntrar?: boolean }
