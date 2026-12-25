import type { EstadoConsultorio, FilaConsultorio, PestanaConsultorio } from '@ecovita/shared';
import { TIPOS_CONSULTA } from '@ecovita/shared';
import type { Tono } from '@/components/ecognia/tonos';
import { corta } from '@/kit';
import { hora } from '../historia/util';

/** Textos de la bandeja del consultorio: pestañas, estados y la línea de tiempo de cada fila. */
export const PESTANAS: { valor: PestanaConsultorio; etiqueta: string; corta: string; icono: string; momento: string; vacio: string }[] = [
  { valor: 'atender', etiqueta: 'Por atender', corta: 'Atender', icono: 'users', momento: 'Cita', vacio: 'No hay pacientes por atender.' },
  { valor: 'consulta', etiqueta: 'En consulta', corta: 'Consulta', icono: 'file-pen-line', momento: 'Inicio', vacio: 'No hay consultas abiertas.' },
  { valor: 'seguimiento', etiqueta: 'Seguimiento', corta: 'Controles', icono: 'calendar-clock', momento: 'Control', vacio: 'No hay controles próximos ni vencidos.' },
  { valor: 'finalizadas', etiqueta: 'Finalizadas', corta: 'Hechas', icono: 'circle-check', momento: 'Consulta', vacio: 'No hay consultas finalizadas en este día.' },
];
export const esPestana = (v: string | null): v is PestanaConsultorio => PESTANAS.some((p) => p.valor === v);

export const ESTADOS: Record<EstadoConsultorio, [string, Tono]> = {
  atencion: ['En atención', 'ok'], sala: ['En sala', 'ok'], confirmada: ['Confirmada', 'info'], pendiente: ['Sin confirmar', 'neutro'],
  borrador: ['Lista para finalizar', 'info'], vencido: ['Vencido', 'peligro'], proximo: ['Próximo', 'info'], finalizada: ['Finalizada', 'ok'],
};

/** 24 → «24 min» · 65 → «1 h 5 min». */
export const enMinutos = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const enDias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

/** Qué se lee en la columna del momento: [dato principal, nota]. */
export function momento(f: FilaConsultorio, hoy: string): [string, string] {
  const deHoy = f.fecha.slice(0, 10) === hoy;
  const cuando = deHoy ? hora(f.fecha) : `${corta(f.fecha)} · ${hora(f.fecha)}`;
  if (f.dias !== null) return [corta(f.fecha), f.dias < 0 ? `Venció hace ${enDias(-f.dias)}` : f.dias === 0 ? 'Es hoy' : `En ${enDias(f.dias)}`];
  if (f.estado === 'borrador') return [cuando, f.guardada ? `Guardada ${f.guardada.slice(0, 10) === hoy ? '' : `${corta(f.guardada)} · `}${hora(f.guardada)}` : ''];
  if (f.estado === 'finalizada') return [cuando, f.minutos ? `Duró ${enMinutos(f.minutos)}` : ''];
  if (f.estado === 'atencion') return [cuando, 'Ya pasó a consulta'];
  return [cuando, f.minutos !== null ? `Espera ${enMinutos(Math.max(0, f.minutos))}` : f.estado === 'sala' ? 'Ya llegó' : 'No ha llegado'];
}
export const datosDe = (f: FilaConsultorio) => [f.edad, f.sexo, f.expediente ?? (f.paciente_id ? 'Sin historia' : 'Sin registrar')].filter(Boolean).join(' · ');
export const tipoDe = (t: string | null) => (t ? (TIPOS_CONSULTA[t]?.[0] ?? '') : '');
export const coincide = (f: FilaConsultorio, q: string) => {
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return n(`${f.nombre} ${f.motivo ?? ''} ${f.expediente ?? ''}`).includes(n(q.trim()));
};
