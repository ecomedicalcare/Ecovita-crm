/** HTML del cuadro nuevo del editor (contenido del informe, no una lista de la interfaz): bordes, ancho, posición y encabezado. */
export interface Pref { filas: number; cols: number; ancho: string; pos: string; bordes: string; enc: boolean }
export function htmlCuadro(p: Pref) {
  const borde = p.bordes === 'si' ? 'border:1px solid #333;' : 'border:1px dashed #cbd5e1;';
  const margen = p.pos === 'centro' ? 'margin:0 auto;' : p.pos === 'der' ? 'margin-left:auto;margin-right:0;' : '';
  const ancho = p.ancho === 'auto' ? '' : `width:${p.ancho}%;`;
  const celda = (enc: boolean) => `<td style="${borde}padding:4px 6px;vertical-align:top${enc ? ';background-color:#f1f5f9' : ''}">${enc ? '<strong><br></strong>' : '<br>'}</td>`;
  const filas = Array.from({ length: p.filas }, (_, i) => `<tr>${Array.from({ length: p.cols }, () => celda(p.enc && i === 0)).join('')}</tr>`).join('');
  return `<table style="${ancho}border-collapse:collapse;${margen}"><tbody>${filas}</tbody></table><p><br></p>`;
}
