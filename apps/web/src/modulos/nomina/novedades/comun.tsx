import { ESTADOS_NOVEDAD, ESTADOS_PRESTAMO, nombreDe, nombreQuincena, quincenaDe, sumarQuincenas, type EstadoNovedad, type EstadoPrestamo } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';

/** Lo común de Novedades y Préstamos (nom-2): quincenas para elegir, insignias de estado y la nota de rechazo. */
export const hoyRD = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' });
export const quincenaActual = () => quincenaDe(hoyRD());

/** Desde `atras` quincenas antes de la actual hasta `adelante` después. */
export function opcionesQuincena(atras = 2, adelante = 6): { valor: string; etiqueta: string }[] {
  const q = quincenaActual();
  return Array.from({ length: atras + adelante + 1 }, (_, i) => {
    const v = sumarQuincenas(q, i - atras);
    return { valor: v, etiqueta: `${nombreQuincena(v)}${v === q ? ' (actual)' : 'neutro'}` };
  });
}

const TONO_NOV: Record<EstadoNovedad, Tono> = { pendiente: 'aviso', aprobada: 'ok', rechazada: 'peligro' };
const TONO_PRE: Record<EstadoPrestamo, Tono> = {
  registrado: 'aviso', aprobado: 'info', activo: 'ok', saldado: 'neutro', rechazado: 'peligro', anulado: 'peligro',
};
export const EstadoNov = ({ e }: { e: EstadoNovedad }) => <Insignia tono={TONO_NOV[e]}>{nombreDe(ESTADOS_NOVEDAD, e)}</Insignia>;
export const EstadoPre = ({ e }: { e: EstadoPrestamo }) => <Insignia tono={TONO_PRE[e]}>{nombreDe(ESTADOS_PRESTAMO, e)}</Insignia>;

/** Pide el motivo (obligatorio) y corre la acción; avisa el resultado. */
export async function conMotivo(titulo: string, boton: string, accion: (nota: string) => Promise<{ mensaje: string }>) {
  const r = await confirmar({ title: titulo, icon: 'warning', confirmButtonText: boton, input: 'text', inputLabel: 'Motivo',
    inputPlaceholder: 'Por qué…', inputValidator: (v: string) => (v.trim().length < 3 ? 'Escribe el motivo (al menos 3 letras).' : null) });
  if (!r.isConfirmed) return;
  try { toast('ok', (await accion(String(r.value ?? '').trim())).mensaje); } catch (x) { toast('error', (x as Error).message); }
}

/** Corre una escritura y avisa el resultado. */
export async function hacer(accion: () => Promise<{ mensaje: string }>) {
  try { toast('ok', (await accion()).mensaje); return true; } catch (x) { toast('error', (x as Error).message); return false; }
}
