/** Celda de texto del CSV; lo que empieza como fórmula (=, +, −, @) lleva un apóstrofo para que Excel no lo ejecute. */
export const c = (v: unknown) => {
  const t = String(v ?? '');
  return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
};
export const n2 = (v: number) => v.toFixed(2);
