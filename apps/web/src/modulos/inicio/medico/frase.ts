import type { MedicoDash } from '@ecovita/shared';

const n = (x: number, uno: string, varios: string) => `${x} ${x === 1 ? uno : varios}`;
/** «Te quedan 5 pacientes por atender y 2 ya esperan en la sala.» y lo que se le está pasando. */
export function fraseMedico(m: MedicoDash): { que: string; mas: string } | null {
  if (!m.atender?.ok) return null;
  const a = m.atender.d, venc = m.seguimiento?.ok ? m.seguimiento.d.destacadas : 0, abiertas = m.consulta?.ok ? m.consulta.d.total : 0;
  const que = !a.total ? 'No quedan pacientes por atender hoy.'
    : `${a.total === 1 ? 'Queda 1 paciente' : `Quedan ${a.total} pacientes`} por atender hoy${a.destacadas ? ` y ${n(a.destacadas, 'ya espera', 'ya esperan')} en la sala` : ''}.`;
  const cosas = [abiertas && n(abiertas, 'consulta sin finalizar', 'consultas sin finalizar'), venc && n(venc, 'control vencido', 'controles vencidos')].filter(Boolean);
  return { que, mas: cosas.length ? `Hay ${cosas.join(' y ')}.` : '' };
}
