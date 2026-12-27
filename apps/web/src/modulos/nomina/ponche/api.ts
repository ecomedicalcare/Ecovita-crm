import type {
  AsignarTurno, CierreAsistencia, ConfigPonche, DatosHoy, DatosRelojes, FilaReloj, HorariosPonche, ListaMarcas, MapeoArchivo, RelojEntrada, ResultadoIngreso, TabletaSede, TurnoEntrada,
  RevisarDispositivoEntrada,
} from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Ponche (pon-1): claves de consulta y llamadas. Cada escritura invalida /api/ponche/. */
export const CLAVE_HORARIOS = '/api/ponche/horarios';
export const horarios = () => api<HorariosPonche>(CLAVE_HORARIOS);

type Respuesta = { mensaje: string };
async function escribir<T = Respuesta>(accion: string, cuerpo: unknown): Promise<T> {
  const r = await api<T>(`/api/ponche/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/ponche/');
  invalidar('/api/ponchar/'); // hon-4c2 (CON-005): un ajuste revisado cambia lo que ve el empleado
  return r;
}
export const guardarTurno = (t: TurnoEntrada) => escribir('turno', t);
export const borrarTurno = (id: number) => escribir('borrar-turno', { id });
export const asignarTurno = (a: AsignarTurno) => escribir('asignar', a);
export const quitarTurno = (empleado_id: number) => escribir('quitar-turno', { empleado_id });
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
export const revisarDispositivo = (id: number, aprobar: boolean) => escribir('revisar-dispositivo', { id, aprobar } satisfies RevisarDispositivoEntrada);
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

// pon-3a: relojes de cualquier marca (Parámetros › Relojes)
export const CLAVE_RELOJES = '/api/ponche/relojes';
export const relojes = () => api<DatosRelojes>(CLAVE_RELOJES);
export const guardarReloj = (r: RelojEntrada) => escribir<Respuesta & { id: number; llave: string | null }>('reloj', r);
export const nuevaLlaveReloj = (id: number) => escribir<Respuesta & { llave: string }>('reloj-llave', { id });
export const borrarReloj = (id: number) => escribir('reloj-borrar', { id });
export const guardarCodigoReloj = (empleado_id: number, reloj_id: number | null, codigo: string) => escribir('reloj-codigo', { empleado_id, reloj_id, codigo });
export const descartarSinDueno = (reloj_id: number, codigo: string) => escribir('reloj-descartar', { reloj_id, codigo });
export const importarReloj = (reloj_id: number, filas: FilaReloj[], mapeo: MapeoArchivo) => escribir<ResultadoIngreso>('reloj-importar', { reloj_id, filas, mapeo });
// pon-5: el enlace propio de la tablet, por sede. La llave va tras «#»: el navegador no la manda al servidor ni queda en sus registros
export const CLAVE_TABLETAS = '/api/ponche/tabletas';
export const tabletas = () => api<TabletaSede[]>(CLAVE_TABLETAS);
export const crearTableta = (sucursal_id: number) => escribir<Respuesta & { llave: string }>('tableta-crear', { sucursal_id });
export const quitarTableta = (sucursal_id: number) => escribir('tableta-quitar', { sucursal_id });
export const enlaceTableta = (llave: string) => `${location.origin}/tableta-ponche#k=${llave}`;
/** La dirección de Ecognia que se escribe en el reloj: la de la API (en el servidor es el mismo sitio). */
export function servidorEcognia() {
  const u = new URL((import.meta.env.VITE_API_URL as string | undefined) || location.origin);
  return { url: u.origin, host: u.hostname, puerto: u.port || (u.protocol === 'https:' ? '443' : '80'), https: u.protocol === 'https:' };
}
