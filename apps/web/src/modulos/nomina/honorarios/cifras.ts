import type { DatosHonorarios } from '@ecovita/shared';
import { nf, type Cifra } from '@/kit';

/** Las tarjetas de arriba cuando la pestaña es Honorarios. */
export function cifrasHonorarios(d: DatosHonorarios | undefined): Cifra[] {
  const n = (e: string) => (d ? nf(d.medicos.filter((m) => m.estado === e).length) : '…');
  return [
    { icono: 'stethoscope', etiqueta: 'Con acuerdo propio', valor: n('propio') },
    { icono: 'percent', etiqueta: 'Con la tabla de la clínica', valor: n('clinica') },
    { icono: 'user-x', etiqueta: 'No cobran honorarios', valor: n('no_cobra') },
    { icono: 'scale', etiqueta: 'Reglas vigentes', valor: d ? nf(d.clinica.length + d.excepciones.length) : '…', nota: 'Clínica y excepciones' },
  ];
}
