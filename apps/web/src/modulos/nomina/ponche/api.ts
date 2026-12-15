import type { AsignarTurno, ConfigPonche, HorariosPonche, TurnoEntrada } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Ponche (pon-1): claves de consulta y llamadas. Cada escritura invalida /api/ponche/. */
export const CLAVE_HORARIOS = '/api/ponche/horarios';
export const horarios = () => api<HorariosPonche>(CLAVE_HORARIOS);

type Respuesta = { mensaje: string };
async function escribir(accion: string, cuerpo: unknown): Promise<Respuesta> {
  const r = await api<Respuesta>(`/api/ponche/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/ponche/');
  return r;
}
export const guardarTurno = (t: TurnoEntrada) => escribir('turno', t);
export const borrarTurno = (id: number) => escribir('borrar-turno', { id });
export const asignarTurno = (a: AsignarTurno) => escribir('asignar', a);
export const guardarSede = (s: { id: number; lat: number; lng: number; radio_m: number }) => escribir('sede', s);
export const guardarReglas = (c: ConfigPonche) => escribir('reglas', c);
