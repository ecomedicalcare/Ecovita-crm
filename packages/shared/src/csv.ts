/**
 * Texto de una celda de CSV o Excel sin riesgo de fórmula: lo que empieza con =, +, -, @, tabulador o retorno lo ejecuta la
 * hoja de cálculo al abrir el archivo. Se le antepone un apóstrofo y se lee tal cual. Los números (también los negativos
 * y los teléfonos con +) pasan igual, para que se puedan sumar. Las comillas y el separador los pone cada exportación.
 */
export function sinFormula(v: unknown): string {
  const t = v == null ? '' : String(v);
  return /^[=+\-@\t\r]/.test(t) && !/^[+-]?\d[\d.,]*%?$/.test(t) ? `'${t}` : t;
}
