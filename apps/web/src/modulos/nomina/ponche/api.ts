import type { AsignarTurno, CierreAsistencia, ConfigPonche, DatosHoy, HorariosPonche, ListaMarcas, TurnoEntrada } from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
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

// pon-2a: hoy, la lista de marcas y las revisiones
export const CLAVE_HOY = '/api/ponche/hoy';
export const hoy = () => api<DatosHoy>(CLAVE_HOY);
export const claveMarcas = (f: { desde: string; hasta: string; sinRevisar: boolean; p: number }) =>
  `/api/ponche/marcas?${new URLSearchParams({ desde: f.desde, hasta: f.hasta, sin_revisar: f.sinRevisar ? '1' : '', pagina: String(f.p) })}`;
export const marcas = (clave: string) => api<ListaMarcas>(clave);
export const rutaFoto = (id: number) => `/api/ponche/foto?id=${id}`;
export const revisarAjuste = (id: number, aprobar: boolean, nota: string | null = null) => escribir('revisar-ajuste', { id, aprobar, nota });
export const revisarDispositivo = (id: number, aprobar: boolean) => escribir('revisar-dispositivo', { id, aprobar });
export const revisarMarca = (id: number) => escribir('revisar-marca', { id });
export const borrarPin = (id: number) => escribir('borrar-pin', { id });

// pon-4a: cierre de la asistencia
export const claveCierre = (quincena: string, hasta: string) => `/api/ponche/cierre?${new URLSearchParams({ quincena, hasta })}`;
export const cierre = (clave: string) => api<CierreAsistencia>(clave);
export async function cerrarAsistencia(quincena: string, hasta: string) {
  const r = await escribir('cerrar-asistencia', { quincena, hasta });
  invalidar('/api/nomina/');
  return r;
}
export async function reabrirAsistencia(id: number, motivo: string) {
  const r = await escribir('reabrir-asistencia', { id, motivo });
  invalidar('/api/nomina/');
  return r;
}

// pon-4b (A12): la asistencia del período en CSV (queda en la bitácora)
export const exportarAsistencia = (desde: string, hasta: string) =>
  descargarArchivo(`/api/ponche/exportar?${new URLSearchParams({ desde, hasta })}`, `asistencia-${desde}-a-${hasta}.csv`);
