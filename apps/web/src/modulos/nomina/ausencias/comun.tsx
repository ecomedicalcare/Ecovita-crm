import { NOMBRE_AUSENCIA, type AusenciaFila, type EstadoAusencia } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { citasAusencia, revisarAusencias } from '../api';
import { dia } from '../textos';
import { hacer } from '../novedades/comun';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';

/** Lo común de Ausencias (nom-8v): insignia de estado, el rango y cuánto dura, y aprobar avisando las citas del médico (D8). */
const TONO: Record<EstadoAusencia, Tono> = { pendiente: 'aviso', aprobada: 'ok', rechazada: 'peligro', anulada: 'peligro' };
const NOMBRE: Record<EstadoAusencia, string> = { pendiente: 'Por aprobar', aprobada: 'Aprobada', rechazada: 'Rechazada', anulada: 'Anulada' };
export const EstadoAus = ({ e }: { e: EstadoAusencia }) => <Insignia tono={TONO[e]}>{NOMBRE[e]}</Insignia>;

export const rango = (a: Pick<AusenciaFila, 'desde' | 'hasta'>) => (a.desde === a.hasta ? dia(a.desde) : `${dia(a.desde)} al ${dia(a.hasta)}`);
export const duracion = (a: Pick<AusenciaFila, 'horas' | 'dias'>) => (a.horas ? `${a.horas} h` : `${a.dias} día${a.dias === 1 ? '' : 's'}`);
/** «Vacaciones», «Permiso sin goce», «Licencia por enfermedad»… */
export function nombreAus(a: Pick<AusenciaFila, 'tipo' | 'con_goce'>): string {
  if (a.tipo === 'permiso') return a.con_goce ? 'Permiso con goce' : 'Permiso sin goce';
  return NOMBRE_AUSENCIA[a.tipo];
}

const esc = (t: string) => t.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Aprueba; si alguna es de un médico con citas esos días, primero las muestra (no se mueven solas). */
export async function aprobarConAviso(filas: AusenciaFila[]) {
  const medicos = filas.filter((a) => a.medico && !a.horas);
  const choques = (await Promise.all(medicos.map(async (a) => ({ a, c: await citasAusencia(a.id).catch(() => []) })))).filter((x) => x.c.length);
  if (choques.length) {
    // HTML armado aquí con todo el texto escapado (los nombres vienen de la base)
    const html = choques.map(({ a, c }) => `<p class="m-0 text-left"><b>${esc(a.empleado)}</b></p><ul class="m-0 pl-4 text-left">${c.slice(0, 8)
      .map((x) => `<li>${dia(x.fecha)} ${esc(x.hora)} · ${esc(x.paciente)}</li>`).join('')}${c.length > 8 ? `<li>y ${c.length - 8} más</li>` : ''}</ul>`).join('');
    const r = await confirmar({ title: 'Tiene citas en esos días', icon: 'warning', confirmButtonText: 'Aprobar igual',
      html: `${html}<p class="m-0 mt-2">Al aprobar, la Agenda deja de ofrecer sus horarios esos días. Reagenda estas citas desde la Agenda.</p>` });
    if (!r.isConfirmed) return false;
  }
  return hacer(() => revisarAusencias(filas.map((a) => a.id), 'aprobar'));
}

/** Pide la nota (obligatoria) y corre la acción. */
export async function conNota(titulo: string, boton: string, ayuda: string, accion: (nota: string) => Promise<{ mensaje: string }>) {
  const r = await confirmar({ title: titulo, icon: 'warning', confirmButtonText: boton, text: ayuda, input: 'textarea', inputLabel: 'Nota',
    inputPlaceholder: 'Por qué…', inputValidator: (v: string) => (v.trim().length < 5 ? 'Escribe la nota (al menos 5 letras).' : null) });
  if (!r.isConfirmed) return;
  try { toast('ok', (await accion(String(r.value ?? '').trim())).mensaje); } catch (x) { toast('error', (x as Error).message); }
}
