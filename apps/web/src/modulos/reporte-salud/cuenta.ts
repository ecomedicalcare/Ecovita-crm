import { cuentaRs, type DatosRs } from '@ecovita/shared';
import { nf } from '@/kit';

/**
 * Cómo se escribe un conteo del reporte: en modo «Para la empresa», de 1 a minimo−1 sale «< minimo» y su porcentaje se
 * oculta (M1, D3); en modo interno, el número tal cual.
 */
export function contador(d: DatosRs) {
  const modo = d.modo ?? 'interno', min = d.minimo ?? 5;
  const oculto = (n: number) => modo === 'empresa' && n > 0 && n < min;
  return { txt: (n: number) => (oculto(n) ? cuentaRs(n, modo, min) : nf(n)), oculto, empresa: modo === 'empresa', min };
}
