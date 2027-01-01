/** Reglas de los avisos de seguridad (av-6), sin dependencias del servidor para probarlas solas. */
const PERMISOS = /permiso|cambiar_rol|editar_rol/;
const BORRADO = /permanente|definitivo|vaciar_papelera|eliminar_masivo|purga_manual|vaciado/;

/** Exportar o bajar en lote. Lo propio (`exportar_mi_…`: mi pago, mi liquidación) no cuenta. */
const EXPORTA = /exportar(?!_mi_)|zip/;
/** Listas completas que avisan siempre, a cualquier hora: todos los pacientes y la bitácora. */
const LISTA_ENTERA = (f: { accion: string; modulo?: string }) => f.accion === 'exportar_bitacora' || (f.accion === 'exportar_csv' && f.modulo === 'pacientes');
/** Abrir el expediente de un paciente (acceso/vistas-clinicas.ts). */
export const FICHAS = ['ficha_ver', 'historia_ver', 'evaluacion_ver'];

/** Qué aviso da una fila de la bitácora (o null). Exportada para las pruebas. */
export function clasificar(f: { accion: string; modulo?: string; hora: string; dia: number }, desde: string, hasta: string): { titulo: string; irregular: boolean; url?: string } | null {
  if (f.accion === 'crear_mi_perfil_medico') return { titulo: '🩺 Perfil de médico por activar', irregular: true, url: '/medicos?vista=directorio' };
  if (PERMISOS.test(f.accion)) return { titulo: '🔐 Permisos cambiados', irregular: true };
  if (BORRADO.test(f.accion)) return { titulo: '🗑️ Borrado para siempre', irregular: true };
  const fuera = f.hora < desde || f.hora >= hasta || f.dia === 7;
  if (LISTA_ENTERA(f)) return { titulo: '📤 Lista completa exportada', irregular: true };
  if (EXPORTA.test(f.accion) && fuera) return { titulo: '📤 Exportación fuera de horario', irregular: true };
  if (f.accion === 'login' && fuera) return { titulo: '🌙 Entrada fuera de horario', irregular: true };
  return null;
}

/** Topes por persona en la última hora; pasarlos da un solo aviso por persona y hora. */
export const TOPE_EXPORTACIONES = 10, TOPE_EXPEDIENTES = 60;

export function clasificarVolumen(v: { exportaciones: number; expedientes: number }): { clave: string; titulo: string; cuerpo: string }[] {
  const r: { clave: string; titulo: string; cuerpo: string }[] = [];
  if (v.exportaciones >= TOPE_EXPORTACIONES) r.push({ clave: 'exportaciones', titulo: '📤 Muchas exportaciones seguidas', cuerpo: `${v.exportaciones} exportaciones en una hora` });
  if (v.expedientes >= TOPE_EXPEDIENTES) r.push({ clave: 'expedientes', titulo: '👁️ Muchos expedientes abiertos', cuerpo: `${v.expedientes} fichas, historias o evaluaciones abiertas en una hora` });
  return r;
}
