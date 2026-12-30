/** Reglas de los avisos de seguridad (av-6), sin dependencias del servidor para probarlas solas. */
const PERMISOS = /permiso|cambiar_rol|editar_rol/;
const BORRADO = /permanente|definitivo|vaciar_papelera|eliminar_masivo|purga_manual|vaciado/;

/** Qué aviso da una fila de la bitácora (o null). Exportada para las pruebas. */
export function clasificar(f: { accion: string; hora: string; dia: number }, desde: string, hasta: string): { titulo: string; irregular: boolean } | null {
  if (PERMISOS.test(f.accion)) return { titulo: '🔐 Permisos cambiados', irregular: true };
  if (BORRADO.test(f.accion)) return { titulo: '🗑️ Borrado para siempre', irregular: true };
  if (f.accion === 'login' && (f.hora < desde || f.hora >= hasta || f.dia === 7)) return { titulo: '🌙 Entrada fuera de horario', irregular: true };
  return null;
}
