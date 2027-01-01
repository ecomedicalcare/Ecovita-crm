import type { FormaEsqueleto } from '@/kit/EsqueletoModulo';

/**
 * Forma del esqueleto de carga de cada pantalla (mov-8, T3): cuántas tarjetas de cifras, si tiene pestañas y cuántas
 * filas de lista se ven al terminar de cargar. Lo escribe tools/auditoria/esqueletos-forma.cjs midiendo cada módulo con
 * datos ficticios; no se edita a mano. Una pantalla que no está aquí usa la forma por defecto del kit.
 * Cada entrada: «ruta:cifras[t][d][b]filas» (t = pestañas, d = cifras debajo de ellas, b = cifras bajas).
 */
const CODIGO =
  '/:4tdb0 /apps:40 /configuracion:00 /conversaciones:00 /item:4tdb8 /item/masivos:1b8 /ars:3td8 /ayuda:0t0 /novedades:00 /contactos:0t8 /papelera:0t8 /gasto-express:30 /nomina:3td0 /contabilidad:4td0 /reportes:4td0 /certificacion-ecf:00 /compras:4td7 /inventario:4tdb8 /empresas:4td0 /notas-evolucion:4td0 /notas-evolucion/nueva:00 /reporte-salud:00 /pacientes:2b8 /pacientes/nuevo:00 /agenda:0t0 /recetas:2tdb8 /ordenes:2tdb7 /vademecum:2tdb0 /certificados:3tdb7 /pacs:0t0 /evaluacion_medica/nueva:00 /evaluacion_medica:4td0 /plantillas:0t0 /medico-legales:1tdb6 /medico-legales/firmar:00 /tareas:4t0 /historia-clinica:0t8 /mis-honorarios:0t0 /ponchar:00 /perfil:4td0 /gestionar-usuarios:4td3 /migracion:03 /base-datos:00 /consultorio:0t0 /consultorio/atender:00 /kit:3tb8';

export const ESQUELETOS: Record<string, FormaEsqueleto> = Object.fromEntries(
  CODIGO.split(' ').map((e) => {
    const [ruta = '', f = ''] = e.split(':');
    const [, c = '0', marcas = '', filas = '0'] = /^(\d)([tdb]*)(\d+)$/.exec(f) ?? [];
    return [ruta, { cifras: +c, pestanas: marcas.includes('t'), debajo: marcas.includes('d'), bajas: marcas.includes('b'), filas: +filas }];
  }),
);
