import type { HacerEco, HechoEco, InicioEco, NovedadesEco, PreguntarEco, PreguntarIaEco, RespuestaEco, ResumenEco, VistoEco } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

const B = '/api/eco/';
const enviar = <T>(accion: string, datos: unknown) => api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
export const claveInicio = (pagina: string) => `${B}inicio?pagina=${encodeURIComponent(pagina)}`;
export const inicio = (clave: string) => api<InicioEco>(clave);
export const CLAVE_RESUMEN = `${B}resumen`;
export const resumen = () => api<ResumenEco>(CLAVE_RESUMEN);
export const preguntar = (p: PreguntarEco) => enviar<RespuestaEco>('preguntar', p);
/** eco-7 · La misma pregunta, a la IA de pago (permiso y tope en la API). */
export const preguntarIa = (p: PreguntarIaEco) => enviar<RespuestaEco>('ia', p);
export const opinar = (turno: number, sirvio: boolean, pregunta: string) => enviar<{ ok: true }>('opinar', { turno, sirvio, pregunta });
/** eco-6 · Hace lo que la persona aprobó (o lo deshace) y refresca lo que lo enseña. */
export const hacer = async (h: HacerEco) => {
  const r = await enviar<HechoEco>('hacer', h);
  for (const p of ['/api/tareas/', '/api/agenda/', '/api/dashboard', CLAVE_RESUMEN]) invalidar(p);
  return r;
};
/** eco-5 · Lo que Eco dice por su cuenta. */
export const CLAVE_NOVEDADES = `${B}novedades`;
export const novedades = () => api<NovedadesEco>(CLAVE_NOVEDADES);
export const marcarVisto = (v: VistoEco) => enviar<{ ok: true }>('visto', v);
export const ajustar = (encendidos: boolean) => enviar<{ encendidos: boolean }>('ajustar', { encendidos });
