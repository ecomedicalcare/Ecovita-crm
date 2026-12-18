/**
 * qr-2a (R1 de PACS, Carlos, 17-dic-2026): el número del estudio en código de barras Code 128 (juego B), para que el
 * técnico lo escanee en los equipos sin lista de trabajo. Devuelve un SVG en negro, sin texto (el número va debajo).
 */
const PATRONES = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232',
];
const INICIO_B = 104, FIN = '2331112';

/** Módulos (anchos de barra y espacio) del texto; solo ASCII imprimible (32–126). */
export function modulosCode128(texto: string): number[] {
  const cods = [...texto].map((c) => c.charCodeAt(0) - 32).filter((n) => n >= 0 && n < 95);
  const suma = cods.reduce((s, n, i) => s + n * (i + 1), INICIO_B);
  return [INICIO_B, ...cods, suma % 103].flatMap((n) => [...PATRONES[n]!].map(Number)).concat([...FIN].map(Number));
}

/** SVG del código (alto en módulos; el ancho sale del texto). */
export function svgCode128(texto: string, alto = 40): string {
  const m = modulosCode128(texto), ancho = m.reduce((s, n) => s + n, 0) + 20;
  let x = 10, barras = '';
  m.forEach((n, i) => { if (i % 2 === 0) barras += `<rect x="${x}" y="0" width="${n}" height="${alto}"/>`; x += n; });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" preserveAspectRatio="none" role="img" aria-label="Código de barras ${texto.replace(/[<>&"]/g, '')}"><g fill="#000">${barras}</g></svg>`;
}
