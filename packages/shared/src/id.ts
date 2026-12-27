/** Un id que venga de fuera: entero y positivo, o 0. Uno con decimales o enorme haría fallar la consulta. */
export const idDe = (x: unknown): number => { const n = Number(x); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
