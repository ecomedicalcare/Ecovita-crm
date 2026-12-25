import type { InicioEco, PreguntarEco, RespuestaEco, ResumenEco } from '@ecovita/shared';
import { api } from '@/lib/api';

const B = '/api/eco/';
const enviar = <T>(accion: string, datos: unknown) => api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
export const claveInicio = (pagina: string) => `${B}inicio?pagina=${encodeURIComponent(pagina)}`;
export const inicio = (clave: string) => api<InicioEco>(clave);
export const CLAVE_RESUMEN = `${B}resumen`;
export const resumen = () => api<ResumenEco>(CLAVE_RESUMEN);
export const preguntar = (p: PreguntarEco) => enviar<RespuestaEco>('preguntar', p);
export const opinar = (turno: number, sirvio: boolean, pregunta: string) => enviar<{ ok: true }>('opinar', { turno, sirvio, pregunta });
