/**
 * Hora de 24 h ("13:30") en 12 h como se lee en RD ("1:30 p. m."). Puro y sin React: lo usan piezas de la interfaz y
 * módulos que se prueban con vitest desde la raíz (res-5: `reservar/clinica.ts`).
 */
export const hora12 = (v: string) => {
  if (!v) return '';
  const [h = 0, m = 0] = v.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};
